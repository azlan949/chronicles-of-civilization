declare module 'yuka' {
  export class Vector3 {
    x: number;
    y: number;
    z: number;
    constructor(x?: number, y?: number, z?: number);
    set(x: number, y: number, z: number): this;
    copy(v: Vector3): this;
    add(v: Vector3): this;
    subVectors(a: Vector3, b: Vector3): this;
    multiplyScalar(s: number): this;
    length(): number;
    lengthSq(): number;
    normalize(): this;
    distanceTo(v: Vector3): number;
  }

  export class GameEntity {
    position: Vector3;
    forward: Vector3;
    neighbors: GameEntity[];
    updateOrientation: boolean;
    neighborhoodRadius: number;
    updateNeighborhood: boolean;
  }

  export class MovingEntity extends GameEntity {
    velocity: Vector3;
    maxSpeed: number;
    getSpeed(): number;
    getSpeedSquared(): number;
  }

  export class SteeringBehavior {
    active: boolean;
    weight: number;
    calculate(vehicle: Vehicle, force: Vector3, delta: number): Vector3;
  }

  export class ArriveBehavior extends SteeringBehavior {
    target: Vector3;
    deceleration: number;
    tolerance: number;
    constructor(target?: Vector3, deceleration?: number, tolerance?: number);
  }

  export class SeparationBehavior extends SteeringBehavior {
    constructor();
  }

  export class SeekBehavior extends SteeringBehavior {
    target: Vector3;
    constructor(target?: Vector3);
  }

  export class Smoother {
    count: number;
    constructor(count?: number);
    calculate(value: Vector3, average: Vector3): Vector3;
  }

  export class SteeringManager {
    vehicle: Vehicle;
    behaviors: SteeringBehavior[];
    constructor(vehicle: Vehicle);
    add(behavior: SteeringBehavior): this;
    remove(behavior: SteeringBehavior): this;
    calculate(delta: number, steeringForce: Vector3): Vector3;
  }

  export class Vehicle extends MovingEntity {
    mass: number;
    maxForce: number;
    steering: SteeringManager;
    smoother: Smoother | null;
    constructor();
    update(delta: number): this;
  }
}
