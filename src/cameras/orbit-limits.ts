// Bounds on the orbit camera, as a host supplies them and as the controller reads them.
//
// Kept free of engine imports: `options.ts` takes `OrbitLimits` from here, and that file's types
// reach consumers who have not installed the engine.

/**
 * Bounds on the orbit camera. Supplying them also keeps the viewer in orbit mode: fly, walk and
 * the start animation would each let the camera leave the bounds.
 */
type OrbitLimits = {
    /** Closest and farthest distance between the camera and the point it orbits, in scene units. */
    distance?: [number, number];
    /**
     * Lowest and highest pitch in degrees. Negative looks down: `[-90, -5]` keeps the camera at
     * least five degrees above the horizon.
     */
    pitch?: [number, number];
    /** The point the camera orbits stays within `radius` of `center`, however it is panned. */
    focus?: { center: [number, number, number]; radius: number };
};

/** {@link OrbitLimits} with every bound present. */
type ResolvedOrbitLimits = {
    distance: [number, number];
    pitch: [number, number];
    focus: { center: [number, number, number]; radius: number } | null;
};

const MIN_DISTANCE = 0.01;

const isRange = (value: unknown): value is [number, number] =>
    Array.isArray(value) && value.length === 2 && value.every((v) => typeof v === 'number' && Number.isFinite(v));

/**
 * Check a host's limits and fill in the bounds it left out. Returns null when no usable bound was
 * given, so a malformed option leaves the camera as free as no option at all.
 *
 * @param limits - The `orbitLimits` option as the host passed it.
 * @returns The limits the orbit controller applies, or null for none.
 */
const resolveOrbitLimits = (limits: unknown): ResolvedOrbitLimits | null => {
    if (!limits || typeof limits !== 'object') return null;
    const { distance, pitch, focus } = limits as OrbitLimits;

    const hasDistance = isRange(distance) && distance[1] > 0;
    const hasPitch = isRange(pitch);
    const center = focus?.center;
    const hasFocus =
        !!focus &&
        Array.isArray(center) &&
        center.length === 3 &&
        center.every((v) => typeof v === 'number' && Number.isFinite(v)) &&
        typeof focus.radius === 'number' &&
        Number.isFinite(focus.radius) &&
        focus.radius >= 0;
    if (!hasDistance && !hasPitch && !hasFocus) return null;

    const near = hasDistance ? Math.max(MIN_DISTANCE, Math.min(distance[0], distance[1])) : MIN_DISTANCE;
    const far = hasDistance ? Math.max(near, distance[0], distance[1]) : Infinity;
    const low = hasPitch ? Math.max(-90, Math.min(pitch[0], pitch[1])) : -90;
    const high = hasPitch ? Math.min(90, Math.max(pitch[0], pitch[1])) : 90;

    return {
        distance: [near, far],
        pitch: [Math.min(low, high), Math.max(low, high)],
        focus: hasFocus ? { center: [center[0], center[1], center[2]], radius: focus.radius } : null
    };
};

export type { OrbitLimits, ResolvedOrbitLimits };
export { resolveOrbitLimits };
