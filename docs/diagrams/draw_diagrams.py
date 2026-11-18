"""Reproduce the project figures: python docs/diagrams/draw_diagrams.py.

Requires Matplotlib. Figures describe the implemented angle-only model;
the free-body drawing is an equivalent fixed-pivot force realization.
"""

from pathlib import Path
import math

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages
from matplotlib.patches import Arc, Circle, FancyArrowPatch, FancyBboxPatch, Polygon

OUT = Path(__file__).resolve().parent
INK = '#122b46'
MUTED = '#52667b'
TEAL = '#087e80'
ORANGE = '#c86c12'
PURPLE = '#7750ad'
RED = '#bd3e43'
LINE = '#d6e1ea'
plt.rcParams.update({
    'font.family': 'DejaVu Sans', 'font.size': 12,
    'svg.fonttype': 'none', 'svg.hashsalt': 'pd-pendulum-diagrams',
    'pdf.fonttype': 42,
})


def text(ax, x, y, value, size=13, color=INK, ha='left', **kwargs):
    return ax.text(x, y, value, fontsize=size, color=color, ha=ha,
                   va='center', linespacing=1.5, **kwargs)


def arrow(ax, start, end, color=INK, lw=2, style='-|>', **kwargs):
    ax.add_patch(FancyArrowPatch(start, end, arrowstyle=style,
                                mutation_scale=15, lw=lw, color=color, **kwargs))


def route(ax, points, color=INK, lw=2):
    ax.plot(*zip(*points[:-1]), color=color, lw=lw)
    arrow(ax, points[-2], points[-1], color=color, lw=lw)


def node(ax, x, y, color=INK):
    ax.add_patch(Circle((x, y), .045, color=color, zorder=6))


def box(ax, x, y, width, height, title, formula=None, color=TEAL):
    ax.add_patch(FancyBboxPatch((x, y), width, height,
                 boxstyle='round,pad=0.02,rounding_size=0.12',
                 facecolor='#f5fafc', edgecolor=color, lw=1.8))
    text(ax, x + width / 2, y + height * (.72 if formula else .5),
         title, 12, color, 'center', weight='bold')
    if formula:
        text(ax, x + width / 2, y + height * .34, formula, 17,
             ha='center')


def summer(ax, x, y, radius=.23):
    ax.add_patch(Circle((x, y), radius, facecolor='white',
                        edgecolor=INK, lw=1.8, zorder=5))
    text(ax, x, y, r'$\Sigma$', 18, ha='center', zorder=6)


def canvas(title, subtitle, page):
    fig, ax = plt.subplots(figsize=(16, 9))
    fig.subplots_adjust(left=0, right=1, bottom=0, top=1)
    ax.set(xlim=(0, 16), ylim=(0, 9), aspect='equal')
    ax.axis('off')
    text(ax, .6, 8.65, 'PD INVERTED-PENDULUM CONTROL LAB', 10,
         TEAL, weight='bold')
    text(ax, .6, 8.12, title, 25, weight='bold')
    text(ax, .6, 7.63, subtitle, 12, MUTED)
    ax.plot([.6, 15.4], [7.28, 7.28], color=LINE, lw=1)
    ax.plot([.6, 15.4], [.55, .55], color=LINE, lw=1)
    text(ax, .6, .28, 'Angle-only linear model  |  Ideal PD  |  MATLAB / Simulink',
         10, MUTED)
    text(ax, 15.35, .28, f'{page:02d} / 04', 10, MUTED, ha='right')
    return fig, ax


def force_figure():
    fig, ax = canvas('System geometry and forces',
        'Equivalent fixed-pivot force realization of the implemented angle equation.', 1)
    text(ax, 1, 6.82, 'A  Geometry', 16, weight='bold')
    px, py, length, angle = 3.0, 2.63, 3.0, math.radians(24)
    bx, by = px + length * math.sin(angle), py + length * math.cos(angle)
    ax.add_patch(Polygon([(2.65, 2.33), (3.35, 2.33), (3, 2.63)],
                         facecolor='#edf3f8', edgecolor=INK, lw=1.5))
    ax.plot([2.1, 3.9], [2.3, 2.3], color=INK, lw=2)
    for x in [2.15 + .19 * i for i in range(10)]:
        ax.plot([x, x - .15], [2.3, 2.12], color=LINE, lw=1.3)
    ax.plot([px, px], [py, 6.18], color=MUTED, lw=1.5, ls=(0, (5, 4)))
    ax.plot([px, bx], [py, by], color=INK, lw=5, solid_capstyle='round')
    ax.add_patch(Circle((px, py), .065, color=INK, zorder=5))
    ax.add_patch(Circle((bx, by), .21, facecolor='#ffe2bc', edgecolor=ORANGE, lw=2, zorder=5))
    text(ax, bx + .38, by + .13, r'$m$', 20, ORANGE)
    text(ax, 2.68, 6.29, 'upright reference', 11, MUTED, 'center')
    text(ax, 4.35, 4.08, r'$L$', 20)
    ax.add_patch(Arc((px, py), 2.0, 2.0, theta1=66, theta2=90, color=TEAL, lw=2))
    arrow(ax, (px + .27, py + .96), (px + .41, py + .91), TEAL, lw=1.7)
    text(ax, 3.33, 3.96, r'$+\theta$', 18, TEAL)
    text(ax, 1.35, 1.72, 'Fixed pivot O; positive angle is clockwise.', 12, MUTED)
    arrow(ax, (5.2, 2.65), (6.2, 2.65), MUTED, lw=1.5)
    arrow(ax, (5.2, 2.65), (5.2, 3.65), MUTED, lw=1.5)
    text(ax, 6.28, 2.65, 'x', 12, MUTED)
    text(ax, 5.2, 3.83, 'y', 12, MUTED, 'center')

    text(ax, 8.0, 6.82, 'B  Free body of the mass', 16, weight='bold')
    fx, fy = 11.1, 4.85
    ax.plot([fx - 1.7 * math.sin(angle), fx + .95 * math.sin(angle)],
            [fy - 1.7 * math.cos(angle), fy + .95 * math.cos(angle)],
            color=LINE, lw=2, ls='--')
    arrow(ax, (fx, fy), (fx - 2.35, fy), TEAL, lw=3)
    text(ax, fx - 1.35, fy + .48, r'$F=u+d$', 18, TEAL, 'center')
    text(ax, fx - 1.35, fy - .4, 'positive equivalent input', 11, TEAL, 'center')
    arrow(ax, (fx, fy), (fx, fy - 1.75), ORANGE, lw=3)
    text(ax, fx + .38, fy - 1.2, r'$mg$', 20, ORANGE)
    arrow(ax, (fx, fy), (fx + .72, fy + 1.62), PURPLE, lw=3)
    text(ax, fx + 1.07, fy + 1.2, r'$N$', 20, PURPLE)
    text(ax, 12.25, 5.45, 'rod constraint force\npositive outward\n(compression)', 11, PURPLE)
    ax.add_patch(Circle((fx, fy), .21, facecolor='#ffe2bc', edgecolor=ORANGE, lw=2, zorder=5))
    text(ax, 9.55, 2.62, 'N acts along the rod: zero moment about O.', 12, MUTED)
    text(ax, 1, 1.16,
         r'Implemented:  $\ddot\theta=\frac{g}{L}\theta-\frac{u+d}{mL}$',
         21)
    text(ax, 8, 1.21, 'Gravity tips a displaced mass away from upright.\n'
         'Positive F opposes positive angular acceleration.', 12, MUTED)
    return fig


def feedback_figure():
    fig, ax = canvas('PD closed-loop block diagram',
        'The plant input sign is negative; the output returns through unity negative feedback.', 2)
    y = 4.65
    text(ax, .65, 5.13, r'$R(s)$', 18)
    arrow(ax, (.7, y), (2.02, y))
    summer(ax, 2.27, y)
    text(ax, 1.92, 5.02, '+', 17)
    text(ax, 2.58, 4.18, '−', 19)
    arrow(ax, (2.51, y), (3.15, y))
    text(ax, 2.8, 5.13, r'$E(s)$', 17, ha='center')
    box(ax, 3.18, 3.88, 3.05, 1.55, 'IDEAL PD CONTROLLER',
        r'$C(s)=K_p+K_d s$')
    arrow(ax, (6.23, y), (7.05, y))
    text(ax, 6.64, 5.13, r'$U(s)$', 17, ha='center')
    summer(ax, 7.3, y)
    text(ax, 6.97, 4.96, '+', 16)
    text(ax, 7.62, 5.48, '+', 16)
    arrow(ax, (7.3, 6.35), (7.3, 4.89), ORANGE)
    text(ax, 7.3, 6.7, r'$D(s)$', 18, ORANGE, 'center')
    text(ax, 8.05, 6.13, 'external disturbance', 11, ORANGE)
    arrow(ax, (7.54, y), (8.6, y))
    text(ax, 8.07, 5.13, r'$F=U+D$', 14, ha='center')
    box(ax, 8.63, 3.88, 3.85, 1.55, 'LINEARIZED PENDULUM',
        r'$G(s)=\frac{-1}{mL s^2-mg}$', PURPLE)
    arrow(ax, (12.48, y), (15.1, y))
    text(ax, 14.4, 5.13, r'$\Theta(s)$', 19, ha='center')
    node(ax, 13.32, y)
    route(ax, [(13.32, y), (13.32, 2.62), (2.27, 2.62), (2.27, 4.41)], TEAL)
    text(ax, 7.8, 2.19, r'Unity feedback:  $Y(s)=\Theta(s)$', 15, TEAL, 'center')
    text(ax, .9, 1.5, r'$\frac{\Theta}{R}=\frac{C G}{1+C G}$', 22)
    text(ax, 4.7, 1.5, r'$\frac{\Theta}{D}=\frac{G}{1+C G}$', 22)
    text(ax, 9, 1.53, 'Zero initial conditions for transfer functions.\n'
         'Stable gains: Kp < −mg and Kd < 0.', 12, MUTED)
    return fig


def realization_figure():
    fig, ax = canvas('Expanded controller and plant',
        'Two equivalent realizations used within the feedback architecture on page 2.', 3)
    text(ax, .8, 6.85, 'A  Ideal PD: proportional and derivative paths in parallel', 15, weight='bold')
    text(ax, .7, 5.45, r'$E(s)$', 18)
    arrow(ax, (1.5, 5.45), (2.3, 5.45))
    node(ax, 2.3, 5.45)
    route(ax, [(2.3, 5.45), (2.3, 6.07), (3.1, 6.07)])
    route(ax, [(2.3, 5.45), (2.3, 4.73), (3.1, 4.73)])
    box(ax, 3.12, 5.68, 2.0, .78, r'$K_p$')
    box(ax, 3.12, 4.34, 2.0, .78, r'$K_d s$')
    # These are gains rather than block headings, so make them readable in slides.
    ax.texts[-2].set_fontsize(19)
    ax.texts[-1].set_fontsize(19)
    route(ax, [(5.12, 6.07), (6.12, 6.07), (6.12, 5.7)])
    route(ax, [(5.12, 4.73), (6.12, 4.73), (6.12, 5.2)])
    summer(ax, 6.12, 5.45)
    text(ax, 6.47, 5.99, '+', 15)
    text(ax, 6.47, 4.92, '+', 15)
    arrow(ax, (6.37, 5.45), (7.85, 5.45))
    text(ax, 7.15, 5.94, r'$U(s)$', 18, ha='center')
    text(ax, 9.0, 5.72, r'$u=K_p e+K_d\dot e$', 21)
    text(ax, 9.0, 4.88, 'Derivative acts on error, including reference changes.\n'
         'An ideal reference step produces a derivative impulse.', 12, MUTED)
    ax.plot([.8, 15.2], [3.92, 3.92], color=LINE, lw=1)
    text(ax, .8, 3.47, 'B  Plant: force-to-acceleration gain, gravity feedback and two integrators', 15, weight='bold')
    y = 2.28
    text(ax, .7, 2.78, r'$F=U+D$', 15)
    arrow(ax, (.8, y), (2.05, y))
    box(ax, 2.08, 1.77, 2.35, 1.02, 'INPUT GAIN', r'$-1/(mL)$')
    arrow(ax, (4.43, y), (5.12, y))
    summer(ax, 5.37, y)
    text(ax, 4.96, 2.63, '+', 15)
    text(ax, 5.72, 1.81, '+', 15)
    arrow(ax, (5.62, y), (6.88, y))
    text(ax, 6.18, 2.85, r'$\ddot\theta$', 20, ha='center')
    box(ax, 6.91, 1.77, 1.6, 1.02, 'INTEGRATOR', r'$1/s$')
    arrow(ax, (8.51, y), (10.05, y))
    text(ax, 9.26, 2.85, r'$\omega=\dot\theta$', 18, ha='center')
    box(ax, 10.08, 1.77, 1.6, 1.02, 'INTEGRATOR', r'$1/s$')
    arrow(ax, (11.68, y), (15.15, y))
    text(ax, 14.8, 2.85, r'$\theta$', 20, ha='center')
    node(ax, 13.25, y)
    ax.plot([13.25, 13.25, 10.97], [y, 1.03, 1.03], color=ORANGE, lw=2)
    arrow(ax, (10.97, 1.03), (10.38, 1.03), ORANGE)
    box(ax, 8.26, .69, 2.1, .68, r'$g/L$', color=ORANGE)
    route(ax, [(8.26, 1.03), (5.37, 1.03), (5.37, 2.03)], ORANGE)
    text(ax, 11.38, .91, 'gravity feedback', 11, ORANGE)
    text(ax, .85, .97, r'Initial states: $\omega(0)=\omega_0,\ \theta(0)=\theta_0$', 12, MUTED)
    return fig


def workflow_figure():
    fig, ax = canvas('MATLAB Online workflow',
        'The browser and MATLAB exchange captured jobs and results through explicit file transfer.', 4)
    w, h, top, bottom = 3.72, 1.25, 5.15, 2.22
    xs = [1, 6.14, 11.28]
    box(ax, xs[0], top, w, h, '1  INTERACTIVE LAB', 'Set parameters + state')
    box(ax, xs[1], top, w, h, '2  DOWNLOAD JOB', '.job.json')
    box(ax, xs[2], top, w, h, '3  MATLAB DRIVE', 'Upload the job', ORANGE)
    arrow(ax, (xs[0] + w, top + h / 2), (xs[1], top + h / 2))
    arrow(ax, (xs[1] + w, top + h / 2), (xs[2], top + h / 2))
    box(ax, xs[2], bottom, w, h, '4  MATLAB ONLINE', 'pendulum_lab_online', PURPLE)
    box(ax, xs[1], bottom, w, h, '5  DOWNLOAD RESULT', '.result.json', PURPLE)
    box(ax, xs[0], bottom, w, h, '6  LOAD RESULT IN LAB', 'View / optional replay')
    arrow(ax, (xs[2] + w / 2, top), (xs[2] + w / 2, bottom + h), ORANGE)
    arrow(ax, (xs[2], bottom + h / 2), (xs[1] + w, bottom + h / 2), PURPLE)
    arrow(ax, (xs[1], bottom + h / 2), (xs[0] + w, bottom + h / 2), TEAL)
    text(ax, 7.94, 4.35, 'CHOOSE ONE JOB', 11, MUTED, 'center', weight='bold')
    text(ax, 7.94, 3.94, 'Toolbox check  /  Simulink  /  Bode  /  Nyquist  /  Root locus  /  Routh',
         12, MUTED, 'center')
    text(ax, 1, 1.37, 'Repeat with a new job after changing settings.\n'
         'Each job preserves the settings captured when it was downloaded.', 12, MUTED)
    text(ax, 9, 1.37, 'Analyses can run independently of simulation.\n'
         'This workflow does not stream live mouse inputs to MATLAB.', 12, MUTED)
    return fig


def main():
    pages = [('system-and-forces', force_figure()),
             ('pd-feedback-loop', feedback_figure()),
             ('expanded-realization', realization_figure()),
             ('matlab-online-workflow', workflow_figure())]
    with PdfPages(OUT / 'pendulum-project-diagrams.pdf',
                  metadata={'Title': 'PD Pendulum: System, Forces and Block Diagrams',
                            'Author': 'PD Inverted-Pendulum Control Lab',
                            'CreationDate': None, 'ModDate': None}) as pdf:
        for name, fig in pages:
            fig.savefig(OUT / f'{name}.svg', metadata={'Date': None}, facecolor='white')
            fig.savefig(OUT / f'{name}.png', dpi=160, facecolor='white')
            pdf.savefig(fig, facecolor='white')
            plt.close(fig)
            print(f'Created {name}.svg and {name}.png')
    print('Created pendulum-project-diagrams.pdf (4 pages)')


if __name__ == '__main__':
    main()
