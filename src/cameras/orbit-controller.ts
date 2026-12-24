import { OrbitController as OrbitControllerPC, Pose, Quat, Vec2, Vec3, math } from 'playcanvas';

import type { Camera, CameraFrame, CameraController } from './camera';
import { DEFAULT_CONTROLLER_DAMPING } from './camera-utils';
import type { ResolvedOrbitLimits } from './orbit-limits';

// the closest the camera comes to its orbit point when no limits are set
const MIN_DISTANCE = 0.01;

const p = new Pose();
const rotation = new Quat();
const forward = new Vec3();
const focus = new Vec3();
const offset = new Vec3();

class OrbitController implements CameraController {
    controller: OrbitControllerPC;

    fov = 90;

    // bounds a host set with the `orbitLimits` option; null leaves the camera free
    private _limits: ResolvedOrbitLimits | null = null;

    constructor() {
        this.controller = new OrbitControllerPC();
        this.controller.zoomRange = new Vec2(MIN_DISTANCE, Infinity);
        this.controller.pitchRange = new Vec2(-90, 90);
        this.controller.rotateDamping = DEFAULT_CONTROLLER_DAMPING;
        this.controller.moveDamping = DEFAULT_CONTROLLER_DAMPING;
        this.controller.zoomDamping = DEFAULT_CONTROLLER_DAMPING;
    }

    /**
     * Bound the camera's distance, pitch and orbit point. The engine's controller clamps the
     * first two itself; the orbit point is held in {@link OrbitController.update}.
     *
     * @param limits - The resolved limits, or null for none.
     */
    setLimits(limits: ResolvedOrbitLimits | null) {
        this._limits = limits;
        if (limits) {
            this.controller.zoomRange = new Vec2(limits.distance[0], limits.distance[1]);
            this.controller.pitchRange = new Vec2(limits.pitch[0], limits.pitch[1]);
        }
    }

    onEnter(camera: Camera): void {
        this._attach(camera);
    }

    update(deltaTime: number, inputFrame: CameraFrame, camera: Camera) {
        const pose = this.controller.update(inputFrame, deltaTime);

        camera.position.copy(pose.position);
        camera.angles.copy(pose.angles);
        camera.distance = pose.distance;
        camera.fov = this.fov;

        // a pan that carries the orbit point out of its bound is undone at the boundary: the
        // view keeps its direction and distance, and slides back along the bound
        const bound = this._limits?.focus;
        if (bound) {
            rotation.setFromEulerAngles(pose.angles).transformVector(Vec3.FORWARD, forward);
            focus.copy(forward).mulScalar(pose.distance).add(pose.position);
            offset.set(focus.x - bound.center[0], focus.y - bound.center[1], focus.z - bound.center[2]);
            const length = offset.length();
            if (length > bound.radius + 1e-6) {
                offset.mulScalar(bound.radius / length);
                focus.set(bound.center[0] + offset.x, bound.center[1] + offset.y, bound.center[2] + offset.z);
                camera.position.copy(forward).mulScalar(-pose.distance).add(focus);
                this._attach(camera);
            }
        }
    }

    onExit(_camera: Camera) {
        // no cleanup needed
    }

    goto(camera: Camera) {
        this.fov = camera.fov;
        this._attach(camera);
    }

    private _attach(camera: Camera) {
        p.position.copy(camera.position);
        p.angles.copy(camera.angles);
        p.distance = Math.max(camera.distance, MIN_DISTANCE);
        if (this._limits) {
            // read from the limits, not the engine controller: its `zoomRange` getter returns the
            // orbit point's unbounded range rather than the one set
            const { distance, pitch } = this._limits;
            // a pose from outside the limits (the authored start view, a picked point) is brought
            // inside about its own orbit point, so the view does not jump sideways
            rotation.setFromEulerAngles(p.angles).transformVector(Vec3.FORWARD, forward);
            focus.copy(forward).mulScalar(p.distance).add(p.position);
            p.distance = math.clamp(p.distance, distance[0], distance[1]);
            p.angles.x = math.clamp(p.angles.x, pitch[0], pitch[1]);
            rotation.setFromEulerAngles(p.angles).transformVector(Vec3.FORWARD, forward);
            p.position.copy(forward).mulScalar(-p.distance).add(focus);
        }
        this.controller.attach(p, false);
    }
}

export { OrbitController };
