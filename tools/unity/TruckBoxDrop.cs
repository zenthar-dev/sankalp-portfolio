using UnityEngine;
using UnityEngine.Events;

namespace IntroEngine.UnityPhysics
{
    /// <summary>
    /// Physically grounded 3-phase rigid-body controller for a box dropped from a moving truck bed:
    ///   Phase A: Container inheritance + edge-tipping angular kick on release.
    ///   Phase B: 9.81 m/s^2 gravity + optional quadratic air drag + offset-CoM tumbling.
    ///   Phase C: 8-corner PhysX impact bounce, Coulomb sliding arrest, and clean sleep settling.
    /// Compatible with both Unity 2022 LTS and Unity 6.
    /// </summary>
    [RequireComponent(typeof(Rigidbody), typeof(BoxCollider))]
    public class TruckBoxDrop : MonoBehaviour
    {
        public enum DropState
        {
            AttachedToBed,
            Airborne,
            Settling,
            Sleeping
        }

        [Header("Box Physical Properties (Cardboard Defaults)")]
        [Tooltip("Cardboard parcel: 2.5-20 kg. Wooden crate: 35-80 kg.")]
        [SerializeField] private float massKg = 15f;

        [Tooltip("Body-local center-of-mass offset (m) so impact creates natural corner tip rather than flat bounce.")]
        [SerializeField] private Vector3 centerOfMassOffset = new Vector3(0.04f, -0.03f, 0.01f);

        [Tooltip("Overrides Unity's default 7 rad/s cap so fast edge tumbles stay unclipped.")]
        [SerializeField] private float maxAngularSpeedRad = 30f;

        [Tooltip("Air density (1.225 kg/m^3 at sea level) and bluff-cuboid drag coefficient (~1.05).")]
        [SerializeField] private bool enableQuadraticAirDrag = true;
        [SerializeField] private float airDensity = 1.225f;
        [SerializeField] private float dragCoefficient = 1.05f;
        [SerializeField] private float angularDamping = 0.25f;

        [Header("Phase A: Container Release & Edge Kick")]
        [Tooltip("Optional truck bed Kinematic Rigidbody moved in FixedUpdate via MovePosition.")]
        [SerializeField] private Rigidbody truckBedBody;

        [Tooltip("Optional release delay after Start if using standalone scripted release (<= 0 disables timer).")]
        [SerializeField] private float autoReleaseDelaySeconds = 0f;

        [Tooltip("Relative ejection velocity in truck-local space when slipping past the container lip (m/s).")]
        [SerializeField] private Vector3 releaseRelativeVelocity = new Vector3(-1.2f, 0.4f, 0.0f);

        [Tooltip("Initial tumbling angular velocity in box-local space from container lip torque (rad/s).")]
        [SerializeField] private Vector3 lipTippingAngularVel = new Vector3(0.8f, 1.1f, 2.4f);

        [Header("Optional Scripted Landing Assist")]
        [Tooltip("Solve v0 = (target - p0 - 0.5*g*T^2)/T on release; PhysX still drives bounce & tumble.")]
        [SerializeField] private bool solveBallisticToTarget = false;
        [SerializeField] private Vector3 landingTargetPoint = Vector3.zero;
        [SerializeField] private float desiredFlightSeconds = 0.80f;

        [Header("Phase C: Ground Impact & Settling")]
        [SerializeField] private float impactFeedbackMinSpeed = 0.6f;
        [SerializeField] private float linearSleepThreshold = 0.05f;
        [SerializeField] private float angularSleepThreshold = 0.12f;
        [SerializeField] private float requiredQuietSeconds = 0.18f;

        [Header("FX & Events")]
        [SerializeField] private ParticleSystem dustImpactPrefab;
        [SerializeField] private UnityEvent<Vector3> onGroundImpact;
        [SerializeField] private UnityEvent onBoxSettled;

        public DropState State { get; private set; } = DropState.AttachedToBed;
        public int BounceCount { get; private set; }
        public Vector3 FirstContactPoint { get; private set; }
        public bool HasContacted { get; private set; }

        private Rigidbody _rb;
        private BoxCollider _box;
        private float _meanProjectedArea;
        private float _quietTimer;
        private float _elapsedSinceStart;
        private int _groundContactCount;
        private Vector3 _initialLocalPos;
        private Quaternion _initialLocalRot;

        private void Awake()
        {
            _rb = GetComponent<Rigidbody>();
            _box = GetComponent<BoxCollider>();

            _initialLocalPos = transform.localPosition;
            _initialLocalRot = transform.localRotation;

            ConfigureRigidbody();
            SetAttachedState(true);
        }

        private void OnValidate()
        {
            massKg = Mathf.Max(0.1f, massKg);
            maxAngularSpeedRad = Mathf.Max(1f, maxAngularSpeedRad);
            airDensity = Mathf.Max(0f, airDensity);
            dragCoefficient = Mathf.Max(0f, dragCoefficient);
            desiredFlightSeconds = Mathf.Max(0.05f, desiredFlightSeconds);
        }

        private void ConfigureRigidbody()
        {
            _rb.mass = massKg;
            _rb.useGravity = true;
            _rb.maxAngularVelocity = maxAngularSpeedRad;
            _rb.interpolation = RigidbodyInterpolation.Interpolate;
            _rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            _rb.centerOfMass = centerOfMassOffset;

#if UNITY_6000_0_OR_NEWER
            _rb.linearDamping = 0f; // Handled cleanly by quadratic drag model
            _rb.angularDamping = angularDamping;
#else
            _rb.drag = 0f;
            _rb.angularDrag = angularDamping;
#endif

            // Mean projected area over all orientations for a convex cuboid: S/4 = 0.5*(wh + hd + dw)
            Vector3 s = Vector3.Scale(_box.size, transform.lossyScale);
            _meanProjectedArea = 0.5f * (s.x * s.y + s.y * s.z + s.z * s.x);
        }

        /// <summary>
        /// Detach from the container bed and start free-fall physics.
        /// Call from TruckBedController, an Animation Event, or a trigger volume.
        /// </summary>
        public void ReleaseFromContainer()
        {
            if (State != DropState.AttachedToBed) return;

            SetAttachedState(false);

            if (solveBallisticToTarget)
            {
                float T = desiredFlightSeconds;
                Vector3 g = Physics.gravity;
                Vector3 launchVel = (landingTargetPoint - transform.position - 0.5f * g * (T * T)) / T;
                SetBodyVelocity(launchVel);
            }
            else
            {
                Vector3 inheritedVel = truckBedBody != null
                    ? truckBedBody.GetPointVelocity(transform.position)
                    : Vector3.zero;
                Vector3 worldRelVel = truckBedBody != null
                    ? truckBedBody.transform.TransformDirection(releaseRelativeVelocity)
                    : releaseRelativeVelocity;
                SetBodyVelocity(inheritedVel + worldRelVel);
            }

            _rb.angularVelocity = transform.TransformDirection(lipTippingAngularVel);
            State = DropState.Airborne;
            BounceCount = 0;
            HasContacted = false;
            _quietTimer = 0f;
        }

        /// <summary>
        /// Restore the box back onto the truck bed mount for repeated playback testing.
        /// </summary>
        public void ResetToBed()
        {
            SetAttachedState(true);
            transform.localPosition = _initialLocalPos;
            transform.localRotation = _initialLocalRot;
            BounceCount = 0;
            HasContacted = false;
            _quietTimer = 0f;
            _elapsedSinceStart = 0f;
            _groundContactCount = 0;
        }

        private void FixedUpdate()
        {
            if (State == DropState.AttachedToBed)
            {
                if (autoReleaseDelaySeconds > 0f)
                {
                    _elapsedSinceStart += Time.fixedDeltaTime;
                    if (_elapsedSinceStart >= autoReleaseDelaySeconds)
                    {
                        ReleaseFromContainer();
                    }
                }
                return;
            }

            if (State == DropState.Sleeping) return;

            // Phase B: quadratic air drag applied at geometric center so offset CoM induces real aerodynamic tilt
            if (enableQuadraticAirDrag)
            {
                Vector3 v = GetBodyVelocity();
                float speed = v.magnitude;
                if (speed > 0.01f)
                {
                    Vector3 dragForce = (-0.5f * airDensity * dragCoefficient * _meanProjectedArea * speed) * v;
                    _rb.AddForceAtPosition(dragForce, transform.position, ForceMode.Force);
                }
            }

            // Phase C: sleep hysteresis once sliding and corner clatter drop below threshold
            if (State == DropState.Settling && _groundContactCount > 0)
            {
                if (GetBodyVelocity().magnitude < linearSleepThreshold &&
                    _rb.angularVelocity.magnitude < angularSleepThreshold)
                {
                    _quietTimer += Time.fixedDeltaTime;
                    if (_quietTimer >= requiredQuietSeconds)
                    {
                        SetBodyVelocity(Vector3.zero);
                        _rb.angularVelocity = Vector3.zero;
                        _rb.Sleep();
                        State = DropState.Sleeping;
                        onBoxSettled?.Invoke();
                    }
                }
                else
                {
                    _quietTimer = 0f;
                }
            }
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (State == DropState.AttachedToBed) return;
            _groundContactCount++;

            if (!HasContacted && collision.contactCount > 0)
            {
                HasContacted = true;
                FirstContactPoint = collision.GetContact(0).point;
            }

            float impactSpeed = collision.relativeVelocity.magnitude;
            if (impactSpeed >= impactFeedbackMinSpeed)
            {
                BounceCount++;
                State = DropState.Settling;
                _quietTimer = 0f;

                if (collision.contactCount > 0)
                {
                    ContactPoint cp = collision.GetContact(0);
                    if (dustImpactPrefab != null)
                    {
                        Instantiate(dustImpactPrefab, cp.point, Quaternion.LookRotation(cp.normal));
                    }
                    onGroundImpact?.Invoke(cp.point);
                }
            }
        }

        private void OnCollisionExit(Collision collision)
        {
            _groundContactCount = Mathf.Max(0, _groundContactCount - 1);
        }

        private void SetAttachedState(bool attached)
        {
            if (truckBedBody != null)
            {
                transform.SetParent(attached ? truckBedBody.transform : null, true);
            }

            _rb.isKinematic = attached;
            if (attached)
            {
                State = DropState.AttachedToBed;
            }
        }

        private Vector3 GetBodyVelocity()
        {
#if UNITY_6000_0_OR_NEWER
            return _rb.linearVelocity;
#else
            return _rb.velocity;
#endif
        }

        private void SetBodyVelocity(Vector3 v)
        {
#if UNITY_6000_0_OR_NEWER
            _rb.linearVelocity = v;
#else
            _rb.velocity = v;
#endif
        }
    }
}
