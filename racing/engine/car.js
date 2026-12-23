// The car on a flat road: two axles, tires that saturate, wings that load them. SI units throughout.
// Known: mass and wheelbase are the 2026 public limits. Everything else is a design choice.
export const CAR = {
  mass: 768, wheelbase: 3.4,
  toFront: 1.87,          // ASSUMED centre of mass to front axle, m (45% of the weight on the front)
  spin: 1000,             // ASSUMED yaw inertia, kg m2
  grip: 1.75,
  gripLoss: 0.035e-3,     // ASSUMED (the public data cannot separate it) friction lost per newton on one tire
  bite: 14,               // ASSUMED sideways force per radian of slip, per newton of load
  downforce: 3.4,
  wingFront: 0.45,        // ASSUMED share of downforce on the front axle
  drag: 0.95,
  power: 560e3,
  trail: 0.03,            // ASSUMED distance the front force acts behind the steering axis, m
};
const G = 9.81, AIR = 1.2;

/** Sideways force of one axle. Rises with slip, then levels off smoothly at the friction limit. */
export function axleForce(slip, load, c = CAR) {
  const limit = Math.max(c.grip - c.gripLoss * load / 2, 1) * load;
  return -limit * Math.tanh(c.bite * load * slip / limit);
}

/** state: [x, y, heading, forward speed, sideways speed, turning rate]. input: {steer rad at the road wheels, push N}. */
export function carRate(input, c = CAR) {
  const back = c.wheelbase - c.toFront;
  return (s, out) => {
    const [, , h, u, v, r] = s, fast = Math.max(u, 3), q = 0.5 * AIR * u * u;
    const loadF = c.mass * G * back / c.wheelbase + q * c.downforce * c.wingFront;
    const loadR = c.mass * G * c.toFront / c.wheelbase + q * c.downforce * (1 - c.wingFront);
    const F = axleForce(Math.atan2(v + c.toFront * r, fast) - input.steer, loadF, c);
    const R = axleForce(Math.atan2(v - back * r, fast), loadR, c);
    const cs = Math.cos(input.steer), sn = Math.sin(input.steer);
    out[0] = u * Math.cos(h) - v * Math.sin(h);
    out[1] = u * Math.sin(h) + v * Math.cos(h);
    out[2] = r;
    out[3] = (input.push - q * c.drag - F * sn) / c.mass + v * r;
    out[4] = (F * cs + R) / c.mass - u * r;
    out[5] = (c.toFront * F * cs - back * R) / c.spin;
  };
}

/** What his hands should feel, N m at the steering axis. The lever shrinks as the front tires near their limit,
 *  so the wheel goes light just before they let go. */
export function wheelTorque(s, steer, c = CAR) {
  const u = Math.max(s[3], 3), back = c.wheelbase - c.toFront;
  const load = c.mass * G * back / c.wheelbase + 0.5 * AIR * u * u * c.downforce * c.wingFront;
  const F = axleForce(Math.atan2(s[4] + c.toFront * s[5], u) - steer, load, c);
  const limit = Math.max(c.grip - c.gripLoss * load / 2, 1) * load, used = Math.min(1, Math.abs(F) / limit);
  return -F * c.trail * (1 - used * used);
}
