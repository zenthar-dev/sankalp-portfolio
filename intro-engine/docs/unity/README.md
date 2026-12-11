# Unity Physics Setup Guide — Truck Box Drop

These C# scripts live in `intro-engine/docs/unity/` for dropping straight into your Unity project's `Assets/Scripts/` folder:

- `TruckBoxDrop.cs`: 3-phase rigid-body controller (inherited bed momentum + lip tipping torque, `9.81 m/s^2` gravity + quadratic air drag + offset CoM tumble, and 8-corner PhysX bounce/friction/sleep settling). Supports Unity 2022 LTS and Unity 6.
- `TruckBedController.cs`: Kinematic `Rigidbody` vehicle suspension controller (`Sedan`, `SUV`, `OffRoad`, `Custom` presets) with asymmetric compression/rebound dampers, digressive blowoff knee, progressive bump stops, tire radial compliance, CG weight bias, and longitudinal bump load transfer, moved in `FixedUpdate` via `MovePosition`/`MoveRotation`.

---

## 1. Project Settings Checklist

1. **Edit > Project Settings > Time:**
   - **Fixed Timestep:** `0.0083333` (`120 Hz` — avoids deep floor penetration and stiff corner jitter).
2. **Edit > Project Settings > Physics:**
   - **Gravity:** `(0, -9.81, 0)`
   - **Bounce Threshold:** `0.45` (disables bounce below `0.45 m/s` so resting boxes never vibrate).
   - **Default Solver Iterations:** `10`
   - **Default Solver Velocity Iterations:** `4`
   - **Sleep Threshold:** `0.005`

---

## 2. Physics Materials (`Assets/Physics/`)

Create two Physics Materials (`PhysicsMaterial` in Unity 6 / `PhysicMaterial` in Unity 2022):

### `PM_AsphaltRoad` (assign to Road/Ground Collider)
- **Dynamic Friction:** `0.65`
- **Static Friction:** `0.75`
- **Bounciness:** `0.35`
- **Friction Combine:** `Average`
- **Bounce Combine:** `Minimum` *(lets each cargo box's own bounciness control rebound cleanly)*

### `PM_CardboardBox` (assign to Box Collider)
- **Dynamic Friction:** `0.48` *(Wooden crate: `0.60`)*
- **Static Friction:** `0.60` *(Wooden crate: `0.72`)*
- **Bounciness:** `0.32` *(Light parcel: `0.35`, Heavy crate: `0.18`)*
- **Friction Combine:** `Average`
- **Bounce Combine:** `Minimum`

---

## 3. Scene Wiring

1. Attach `TruckBedController` to the Truck Bed GameObject (make sure its `Rigidbody` has **Is Kinematic = true** and **Interpolate = Interpolate**).
2. Attach `TruckBoxDrop` + `BoxCollider` (`PM_CardboardBox`) + `Rigidbody` to each cargo box prefab, assign `truckBedBody` to the Truck Bed `Rigidbody`, and register the box in `TruckBedController.cargoToRelease`.
3. Choose **Ballistic Target Assist** (`solveBallisticToTarget = true`, target `(0, 0.35, 0)`) if you need a guaranteed landing spot on camera, or leave it `false` for pure physical velocity inheritance and lip slip.
4. For realistic **physical overhang release without a timer/position script**, simply keep `Rigidbody.isKinematic = false` at startup, place the boxes unparented atop the truck bed collider, and let a truck bump or deceleration break static friction naturally.
