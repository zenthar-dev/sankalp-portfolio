using UnityEngine;

namespace IntroEngine.UnityPhysics
{
    /// <summary>
    /// Physically damped 2-DOF (heave + pitch) + 2-axle tire-compliant vehicle suspension
    /// controller driving a kinematic Rigidbody truck/SUV bed over speed breakers.
    /// Features asymmetric compression vs. rebound shock damping, digressive blowoff knee,
    /// progressive bump stops, travel limits, CG mass bias, and longitudinal bump load transfer.
    /// </summary>
    [RequireComponent(typeof(Rigidbody))]
    public class TruckBedController : MonoBehaviour
    {
        public enum VehiclePreset
        {
            Custom,
            Sedan,
            SUV,
            OffRoad
        }

        [Header("Vehicle Preset & Travel")]
        [SerializeField] private VehiclePreset preset = VehiclePreset.SUV;
        [SerializeField] private float speedMps = 19f;
        [SerializeField] private float startX = -30f;
        [SerializeField] private float wheelbaseMeters = 4.2f;
        [Range(0.35f, 0.70f)]
        [SerializeField] private float frontWeightBias = 0.53f;
        [SerializeField] private float pitchGyrationRadius = 1.55f;

        [Header("Speed Breaker Geometry")]
        [SerializeField] private float bumpCenterX = 0f;
        [SerializeField] private float bumpHeightMeters = 0.12f;
        [SerializeField] private float bumpWidthMeters = 1.0f;

        [Header("Tunable Suspension & Shock Absorbers")]
        [Tooltip("Sprung ride natural frequency in Hz (Sedan ~1.35, SUV ~1.65, Off-Road ~1.85).")]
        [SerializeField] private float rideFrequencyHz = 1.65f;

        [Tooltip("Softer compression damping ratio (0.30-0.42) so wheels soak bumps cleanly.")]
        [SerializeField] private float compressionDampingRatio = 0.36f;

        [Tooltip("Stiffer rebound damping ratio (0.72-0.90) to rapidly arrest post-bump oscillation.")]
        [SerializeField] private float reboundDampingRatio = 0.84f;

        [Tooltip("Digressive damper knee speed (m/s); above this velocity blowoff prevents harsh spikes.")]
        [SerializeField] private float damperKneeSpeed = 0.80f;
        [Range(0.2f, 1.0f)]
        [SerializeField] private float highSpeedDampingScale = 0.48f;

        [Header("Travel Limits & Bump Stops")]
        [SerializeField] private float maxCompressionMeters = 0.18f;
        [SerializeField] private float maxDroopMeters = 0.16f;
        [Range(0.55f, 0.90f)]
        [SerializeField] private float bumpStopFraction = 0.72f;
        [SerializeField] private float bumpStopStiffnessFactor = 3.5f;

        [Header("Tire Compliance & Load Transfer")]
        [SerializeField] private float tireFrequencyHz = 11.0f;
        [SerializeField] private float tireDampingRatio = 0.28f;
        [SerializeField] private float unsprungMassRatio = 0.12f;
        [SerializeField] private float upslopeLiftGain = 0.22f;
        [SerializeField] private float loadTransferFactor = 0.18f;

        [Header("Cargo Release Trigger")]
        [SerializeField] private TruckBoxDrop[] cargoToRelease;
        [SerializeField] private float releaseAtTruckX = 2.45f;

        public float BodyHeaveMeters => _bodyHeave;
        public float BodyPitchRadians => _bodyPitch;
        public bool FrontAxleGrounded => _frontGrounded;
        public bool RearAxleGrounded => _rearGrounded;

        private Rigidbody _rb;
        private float _baseY;
        private float _currentX;
        private float _frontLocalX;
        private float _rearLocalX;
        private bool _released;

        // Sprung body state (heave m, pitch rad)
        private float _bodyHeave;
        private float _bodyHeaveVel;
        private float _bodyPitch;
        private float _bodyPitchVel;

        // Unsprung axle states relative to flat ride wheel height
        private float _frontAxleLift;
        private float _frontAxleVel;
        private bool _frontGrounded = true;

        private float _rearAxleLift;
        private float _rearAxleVel;
        private bool _rearGrounded = true;

        private void OnValidate()
        {
            ApplyPresetIfSelected();
            wheelbaseMeters = Mathf.Max(1.0f, wheelbaseMeters);
            rideFrequencyHz = Mathf.Max(0.5f, rideFrequencyHz);
            compressionDampingRatio = Mathf.Clamp(compressionDampingRatio, 0.1f, 1.5f);
            reboundDampingRatio = Mathf.Clamp(reboundDampingRatio, 0.1f, 2.0f);
            maxCompressionMeters = Mathf.Max(0.04f, maxCompressionMeters);
            maxDroopMeters = Mathf.Max(0.04f, maxDroopMeters);
            unsprungMassRatio = Mathf.Clamp(unsprungMassRatio, 0.05f, 0.35f);
        }

        private void Awake()
        {
            ApplyPresetIfSelected();
            _rb = GetComponent<Rigidbody>();
            _rb.isKinematic = true;
            _rb.interpolation = RigidbodyInterpolation.Interpolate;

            _baseY = transform.position.y;
            ResetTruck();
        }

        public void ApplyPresetIfSelected()
        {
            switch (preset)
            {
                case VehiclePreset.Sedan:
                    rideFrequencyHz = 1.35f;
                    compressionDampingRatio = 0.30f;
                    reboundDampingRatio = 0.72f;
                    damperKneeSpeed = 0.65f;
                    highSpeedDampingScale = 0.45f;
                    maxCompressionMeters = 0.12f;
                    maxDroopMeters = 0.11f;
                    bumpStopFraction = 0.75f;
                    bumpStopStiffnessFactor = 4.0f;
                    tireFrequencyHz = 12.5f;
                    tireDampingRatio = 0.25f;
                    frontWeightBias = 0.56f;
                    break;
                case VehiclePreset.SUV:
                    rideFrequencyHz = 1.65f;
                    compressionDampingRatio = 0.36f;
                    reboundDampingRatio = 0.84f;
                    damperKneeSpeed = 0.80f;
                    highSpeedDampingScale = 0.48f;
                    maxCompressionMeters = 0.18f;
                    maxDroopMeters = 0.16f;
                    bumpStopFraction = 0.72f;
                    bumpStopStiffnessFactor = 3.5f;
                    tireFrequencyHz = 11.0f;
                    tireDampingRatio = 0.28f;
                    frontWeightBias = 0.53f;
                    break;
                case VehiclePreset.OffRoad:
                    rideFrequencyHz = 1.85f;
                    compressionDampingRatio = 0.42f;
                    reboundDampingRatio = 0.88f;
                    damperKneeSpeed = 1.05f;
                    highSpeedDampingScale = 0.52f;
                    maxCompressionMeters = 0.25f;
                    maxDroopMeters = 0.22f;
                    bumpStopFraction = 0.72f;
                    bumpStopStiffnessFactor = 3.2f;
                    tireFrequencyHz = 9.5f;
                    tireDampingRatio = 0.32f;
                    frontWeightBias = 0.52f;
                    break;
            }
        }

        private void FixedUpdate()
        {
            float dt = Time.fixedDeltaTime;
            _currentX += speedMps * dt;

            _frontLocalX = wheelbaseMeters * (1f - frontWeightBias);
            _rearLocalX = -wheelbaseMeters * frontWeightBias;

            float omega = 2f * Mathf.PI * rideFrequencyHz;
            float zF = _bodyHeave + _frontLocalX * _bodyPitch;
            float zFdot = _bodyHeaveVel + _frontLocalX * _bodyPitchVel;
            float zR = _bodyHeave + _rearLocalX * _bodyPitch;
            float zRdot = _bodyHeaveVel + _rearLocalX * _bodyPitchVel;

            float aF0 = ComputeCornerAccel(_frontAxleLift - zF, _frontAxleVel - zFdot, omega);
            float aR0 = ComputeCornerAccel(_rearAxleLift - zR, _rearAxleVel - zRdot, omega);

            StepAxle(_currentX + _frontLocalX, zF, zFdot, aF0, dt, ref _frontAxleLift, ref _frontAxleVel, ref _frontGrounded);
            StepAxle(_currentX + _rearLocalX, zR, zRdot, aR0, dt, ref _rearAxleLift, ref _rearAxleVel, ref _rearGrounded);

            float compF = Mathf.Clamp(_frontAxleLift - zF, -maxDroopMeters * 1.35f, maxCompressionMeters * 1.35f);
            float compR = Mathf.Clamp(_rearAxleLift - zR, -maxDroopMeters * 1.35f, maxCompressionMeters * 1.35f);

            float aF = ComputeCornerAccel(compF, _frontAxleVel - zFdot, omega);
            float aR = ComputeCornerAccel(compR, _rearAxleVel - zRdot, omega);

            float invK2 = 1f / (pitchGyrationRadius * pitchGyrationRadius);
            float slopeF = Mathf.Max(0f, BumpSlope(_currentX + _frontLocalX));
            float slopeR = Mathf.Max(0f, BumpSlope(_currentX + _rearLocalX));
            float loadTransfer = -loadTransferFactor * (slopeF * Mathf.Abs(aF) + slopeR * Mathf.Abs(aR)) * invK2;

            float aHeave = frontWeightBias * aF + (1f - frontWeightBias) * aR;
            float aPitch = (frontWeightBias * _frontLocalX * aF + (1f - frontWeightBias) * _rearLocalX * aR) * invK2 + loadTransfer;

            // Semi-implicit Euler integration
            _bodyHeaveVel += aHeave * dt;
            _bodyHeave += _bodyHeaveVel * dt;
            _bodyPitchVel += aPitch * dt;
            _bodyPitch += _bodyPitchVel * dt;

            Vector3 nextPos = new Vector3(_currentX, _baseY + _bodyHeave, transform.position.z);
            Quaternion nextRot = Quaternion.Euler(0f, 0f, _bodyPitch * Mathf.Rad2Deg);
            _rb.MovePosition(nextPos);
            _rb.MoveRotation(nextRot);

            if (!_released && _currentX >= releaseAtTruckX)
            {
                _released = true;
                if (cargoToRelease != null)
                {
                    for (int i = 0; i < cargoToRelease.Length; i++)
                    {
                        if (cargoToRelease[i] != null)
                        {
                            cargoToRelease[i].ReleaseFromContainer();
                        }
                    }
                }
            }
        }

        private float BumpHeight(float worldX)
        {
            float u = worldX - (bumpCenterX - bumpWidthMeters * 0.5f);
            if (u <= 0f || u >= bumpWidthMeters) return 0f;
            return 0.5f * bumpHeightMeters * (1f - Mathf.Cos((2f * Mathf.PI * u) / bumpWidthMeters));
        }

        private float BumpSlope(float worldX)
        {
            float u = worldX - (bumpCenterX - bumpWidthMeters * 0.5f);
            if (u <= 0f || u >= bumpWidthMeters) return 0f;
            return 0.5f * bumpHeightMeters * ((2f * Mathf.PI) / bumpWidthMeters) * Mathf.Sin((2f * Mathf.PI * u) / bumpWidthMeters);
        }

        private float ComputeCornerAccel(float comp, float compVel, float omega)
        {
            float omega2 = omega * omega;
            float spring = omega2 * comp;

            // Asymmetric digressive damping: soft compression absorbs impact, stiff rebound prevents bounce
            float zeta = compVel >= 0f ? compressionDampingRatio : reboundDampingRatio;
            float absV = Mathf.Abs(compVel);
            float effV = absV <= damperKneeSpeed ? absV : damperKneeSpeed + (absV - damperKneeSpeed) * highSpeedDampingScale;
            float signedV = compVel >= 0f ? effV : -effV;
            float damper = 2f * zeta * omega * signedV;

            float endStop = 0f;
            float compStart = bumpStopFraction * maxCompressionMeters;
            if (comp > compStart)
            {
                float excess = comp - compStart;
                float ratio = excess / Mathf.Max(0.01f, maxCompressionMeters - compStart);
                endStop += omega2 * bumpStopStiffnessFactor * ratio * ratio * excess;
                if (compVel > 0f) endStop += 2f * reboundDampingRatio * omega * ratio * compVel;
            }

            float droopStart = bumpStopFraction * maxDroopMeters;
            if (-comp > droopStart)
            {
                float excess = -comp - droopStart;
                float ratio = excess / Mathf.Max(0.01f, maxDroopMeters - droopStart);
                endStop -= omega2 * bumpStopStiffnessFactor * ratio * ratio * excess;
                if (compVel < 0f) endStop += 2f * reboundDampingRatio * omega * ratio * compVel;
            }

            return spring + damper + endStop;
        }

        private void StepAxle(
            float worldX,
            float zBody,
            float zBodyDot,
            float aCorner,
            float dt,
            ref float lift,
            ref float vel,
            ref bool grounded)
        {
            float g = Mathf.Abs(Physics.gravity.y);
            float h = BumpHeight(worldX);
            float slope = h > 0f ? BumpSlope(worldX) : 0f;
            float tireOmega = 2f * Mathf.PI * tireFrequencyHz;

            if (grounded)
            {
                float deflect = Mathf.Max(0f, h - lift);
                float rampVy = h > 0f ? Mathf.Max(0f, speedMps * slope * upslopeLiftGain) : 0f;

                if (worldX <= bumpCenterX)
                {
                    lift = h;
                    if (h > 0f)
                    {
                        float tireAccel = tireOmega * tireOmega * deflect + 2f * tireDampingRatio * tireOmega * Mathf.Max(0f, rampVy - vel);
                        vel = Mathf.Max(vel * 0.94f, Mathf.Min(rampVy, vel + tireAccel * dt));
                    }
                    else
                    {
                        vel = 0f;
                    }
                }
                else
                {
                    float springPushDown = Mathf.Max(0f, aCorner) / unsprungMassRatio;
                    float predVy = vel - (g + 0.15f * springPushDown) * dt;
                    float predLift = lift + predVy * dt;

                    if (h < predLift - 1e-5f)
                    {
                        grounded = false;
                        vel = predVy;
                        lift = predLift;
                    }
                    else
                    {
                        lift = h;
                        vel = h > 0f ? Mathf.Max(vel * 0.94f, rampVy) : 0f;
                    }
                }
            }
            else
            {
                float droopPushDown = Mathf.Max(0f, aCorner) / unsprungMassRatio;
                vel -= (g + 0.18f * droopPushDown) * dt;
                lift += vel * dt;

                float minLift = zBody - maxDroopMeters;
                if (lift < minLift && h < minLift)
                {
                    lift = minLift;
                    if (vel < zBodyDot) vel = zBodyDot;
                }

                if (lift <= h)
                {
                    lift = h;
                    vel = 0f;
                    grounded = true;
                }
            }
        }

        public void ResetTruck()
        {
            _currentX = startX;
            _released = false;
            _bodyHeave = 0f;
            _bodyHeaveVel = 0f;
            _bodyPitch = 0f;
            _bodyPitchVel = 0f;
            _frontAxleLift = 0f;
            _frontAxleVel = 0f;
            _frontGrounded = true;
            _rearAxleLift = 0f;
            _rearAxleVel = 0f;
            _rearGrounded = true;

            if (_rb != null)
            {
                _rb.position = new Vector3(_currentX, _baseY, transform.position.z);
                _rb.rotation = Quaternion.identity;
            }

            if (cargoToRelease != null)
            {
                for (int i = 0; i < cargoToRelease.Length; i++)
                {
                    if (cargoToRelease[i] != null)
                    {
                        cargoToRelease[i].ResetToBed();
                    }
                }
            }
        }
    }
}
