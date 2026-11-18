# System, forces and block diagrams

Use these figures when presenting the project. The drawings follow the implemented
angle-only model and its negative plant-input sign. Download the
[four-page PDF](pendulum-project-diagrams.pdf) for a complete presentation handout.
Each drawing is also available as a high-resolution PNG and an editable SVG.

## 1. System geometry and forces

![Pendulum geometry and equivalent free-body diagram](system-and-forces.svg)

[PNG](system-and-forces.png) · [SVG](system-and-forces.svg)

The angle is measured clockwise from the upright vertical. The mass is `m`, rod
length is `L`, gravity acts downward as `mg`, and `N` is the axial constraint force
of the rod. The positive direction for `N` is outward (compression); its actual
value can change sign. It has no moment about the pivot.

The free-body panel uses an **equivalent fixed-pivot force realization**:
positive `F = u + d` acts to the left at the mass. With the illustrated angle
direction, gravity contributes `+mgL sin(theta)` and the horizontal force contributes
`-FL cos(theta)` to the moment about the pivot. A point mass on a massless rigid rod
would therefore give

$$
mL^2\ddot\theta=mgL\sin\theta-(u+d)L\cos\theta.
$$

Using `sin(theta) ≈ theta` and `cos(theta) ≈ 1` gives the **implemented linear model**:

$$
\ddot\theta=\frac{g}{L}\theta-\frac{u+d}{mL}.
$$

This is a force interpretation of the equation, not a full moving-cart free-body
model. The app draws its signed input indicator at the decorative cart; cart
translation and cart mass are not states in the simulation. The nonlinear moment
equation above explains the illustration and is not simulated by the current code.

## 2. PD feedback loop

![PD feedback with disturbance and negative unity feedback](pd-feedback-loop.svg)

[PNG](pd-feedback-loop.png) · [SVG](pd-feedback-loop.svg)

The reference and measured angle form `e = r - theta`. The ideal PD controller
`C(s) = Kp + Kd s` generates `u`. The disturbance is added before the plant,
`G(s) = -1/(mL s² - mg)`. The negative sign belongs to the plant, while the
measurement is returned to the negative input of the error junction.

For zero initial conditions:

$$
\frac{\Theta}{R}=\frac{CG}{1+CG},\qquad
\frac{\Theta}{D}=\frac{G}{1+CG}.
$$

The characteristic polynomial is `mL s² - Kd s - (mg + Kp)`. With positive mass
and length, stable gains require `Kp < -mg` and `Kd < 0`.

## 3. Expanded controller and plant

![Parallel PD paths and plant integrator realization](expanded-realization.svg)

[PNG](expanded-realization.png) · [SVG](expanded-realization.svg)

The upper diagram splits the error into proportional and ideal derivative paths,
then adds them to form `u`. The derivative acts on error, including reference
changes. The lower diagram implements `theta_ddot = (g/L)theta - F/(mL)` using
an input gain, positive gravity feedback and two integrators. Their initial states
are angular velocity `omega0` and angle `theta0`.

These are expansions of the blocks on page 2. The supplied Simulink model uses
a state-space plant; the integrator drawing is its equivalent realization, not a
screenshot or a claim about the exact graphical layout inside the `.slx` file.

## 4. MATLAB Online workflow

![Captured job and result transfer between the lab and MATLAB Online](matlab-online-workflow.svg)

[PNG](matlab-online-workflow.png) · [SVG](matlab-online-workflow.svg)

The app captures a job, the user uploads/runs it in MATLAB Online, and the result
is downloaded and loaded into the app. Analysis jobs can run independently of a
time simulation. Simulation replay is optional. This is explicit file transfer;
the diagram does not imply that mouse actions stream live to Simulink.

## Reproduce the figures

From the repository root, with Python and Matplotlib available:

```bash
python docs/diagrams/draw_diagrams.py
```

The script creates all four SVGs, 2560 × 1440 PNGs, and the combined vector PDF.
No MATLAB session is needed to render these explanatory figures. Numerical
validation is documented in the [verification report](../../verification/matlab-online-2026-11-18.md).
