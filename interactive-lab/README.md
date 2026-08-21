# Interactive PD Pendulum State Lab

This browser simulation provides a qualitative, real-time view of the same linearized inverted-pendulum plant and PD controller used by the MATLAB/Simulink model.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL shown in the terminal. Use the controls to change the plant and controller parameters during simulation, apply force pulses, drag the pendulum bob, pause/reset the state, and record a WebM animation.

The visualization is intended for intuition and teaching. Use the MATLAB/Simulink implementation for formal numerical analysis and verification.
