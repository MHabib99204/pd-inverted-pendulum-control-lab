import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

const project = fileURLToPath(new URL('../', import.meta.url));
const repository = path.dirname(project);
const online = process.argv.includes('--online');
const output = path.join(repository, 'release', online ? 'matlab-online-lab' : 'matlab-lab');
const temporary = await mkdtemp(path.join(project, '.matlab-export-'));
try {
  const entry = path.join(temporary, 'entry.tsx');
  await writeFile(entry, `import {createRoot} from 'react-dom/client';import Home from ${JSON.stringify(path.join(project, 'app/page.tsx'))};createRoot(document.getElementById('root')!).render(<Home/>);`);
  const bundle = await build({
    configFile: false, root: project, plugins: [react()], logLevel: 'warn',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: { write: false, lib: { entry, name: 'PendulumLab', formats: ['iife'], fileName: 'pendulum' }, chunkSizeWarningLimit: 2500 },
  });
  const outputs = (Array.isArray(bundle) ? bundle : [bundle]).flatMap(value => value.output);
  const javascript = outputs.filter(value => value.type === 'chunk').map(value => value.code).join('\n').replace(/<\/script/gi, '<\\/script');
  const css = ':root{--font-geist-sans:Arial,sans-serif;--font-geist-mono:monospace;}\n' + (await readFile(path.join(project, 'app/globals.css'), 'utf8')).replace("@import 'tailwindcss';", '');
  await mkdir(output, { recursive: true });
  await writeFile(path.join(output, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PD Pendulum — MATLAB Lab</title><style>${css}</style></head><body><div id="root"></div><script>${javascript}</script></body></html>`);
  const files = [
    ...(online ? ['matlab-online/README.md'] : ['matlab-bridge/server.mjs', 'matlab-bridge/start-windows.cmd', 'matlab-bridge/README.md', 'interactive-lab/lib/matlab-contract.ts', 'interactive-lab/lib/simulation.ts']),
    'matlab-simulink/build_pd_closed_loop.m', 'matlab-simulink/pendulum_lab_capabilities.m',
    'matlab-simulink/pendulum_lab_run.m', 'matlab-simulink/tests/test_lab_bridge.m',
    'matlab-simulink/pendulum_lab_analyze.m', 'matlab-simulink/pendulum_lab_routh.m',
    'matlab-simulink/tests/test_lab_analysis.m',
    'matlab-simulink/pendulum_lab_online.m', 'matlab-simulink/tests/test_lab_online.m',
  ];
  for (const file of files) {
    await mkdir(path.dirname(path.join(output, file)), { recursive: true });
    if (file.endsWith('.cmd')) await writeFile(path.join(output, file), (await readFile(path.join(repository, file), 'utf8')).replace(/\r?\n/g, '\r\n'));
    else await copyFile(path.join(repository, file), path.join(output, file));
  }
  if (online) {
    await writeFile(path.join(output, 'check-matlab-online.job.json'), JSON.stringify({ schemaVersion: 1, workflow: 'matlab-online', jobId: randomUUID(), createdAt: new Date().toISOString(), parameterSource: 'current', operation: 'check', request: {} }, null, 2));
    await writeFile(path.join(output, 'START-HERE.txt'), [
      'PD Pendulum — MATLAB Online', '',
      'No Windows MATLAB installation, CMD, Node.js or local URL is required.',
      '1. Extract this ZIP. Open index.html in Chrome, Edge, Firefox or Safari.',
      '2. Sign in to https://matlab.mathworks.com/ with your university account.',
      '3. Upload this package\'s matlab-simulink folder to MATLAB Drive.',
      '   If uploading a folder is inconvenient, upload the ZIP and unzip it in MATLAB Online.',
      '4. Open the matlab-simulink folder in MATLAB Online.',
      '   For a first check you can run: pendulum_lab_online(\'../check-matlab-online.job.json\')',
      '5. In the lab: System block diagram -> MATLAB Online -> Download toolbox check job.',
      '6. Upload that .job.json file to MATLAB Drive.',
      '7. In the MATLAB Online Command Window run: pendulum_lab_online',
      '   Select the uploaded job in the file picker. If preferred, pass its full path.',
      '8. Download the .result.json file printed by MATLAB from matlab-simulink/online-results.',
      '9. In the lab click Load MATLAB Online result and select that file.',
      'Repeat steps 5-9 with a Simulink, Bode, Nyquist, root-locus or Routh-table job.', '',
      'The file download prepares a job; it does not automatically execute MATLAB Online.',
      'After importing a simulation, replay is optional. Analysis can use that run\'s settings.',
      'Simulation requires Simulink. Plots require Control System Toolbox. Routh needs MATLAB only.',
      'See matlab-online/README.md for details and verification commands.',
    ].join('\n'));
  } else {
  await writeFile(path.join(output, 'Start MATLAB Lab.cmd'), '@echo off\r\ncall "%~dp0matlab-bridge\\start-windows.cmd"\r\n');
  await writeFile(path.join(output, 'START-HERE.txt'), [
    'PD Pendulum — Windows MATLAB bridge', '',
    'UPDATING: Close the old bridge terminal before starting this version.', '',
    '1. Extract the entire ZIP on the Windows computer where MATLAB is installed.',
    '2. Install Node.js 22.13 or newer if it is not already installed. No npm install is needed for this bundle.',
    '3. Double-click Start MATLAB Lab.cmd and keep its terminal window open.',
    '4. Open http://127.0.0.1:8765/ in Chrome or Edge ON THAT WINDOWS COMPUTER.',
    '5. Open System block diagram, then click Check MATLAB & toolboxes.',
    '   Select MATLAB environment -> Desktop MATLAB local bridge first.',
    '6. Choose Bode gain / phase, Plot Nyquist, Plot root locus, or Routh-Hurwitz table.',
    '   These analyses do not require running Simulink first.',
    '7. Optionally Run Simulink, then Replay MATLAB result in animation.',
    '   The Analyze dropdown can also use the last Simulink run settings.', '',
    'Simulation needs MATLAB + Simulink. Bode/Nyquist/root locus need MATLAB + Control System Toolbox.',
    'The Routh-Hurwitz table only needs MATLAB.',
    'Bode frequency is omega (rad/s); Nyquist axes are Re/Im L(j*omega).',
    'Root locus is in the s=sigma+j*omega plane, sweeping a multiplier alpha on the selected PD gains.',
    'This is a batch-run/replay connection, not a live continuously stepped Simulink session.',
    'MATLAB may take a minute to start. Runs hold the selected reference and disturbance constant.',
    'The current cloud chat cannot execute or verify your Windows MATLAB installation.', '',
    'If MATLAB is not found, see matlab-bridge/README.md for MATLAB_EXECUTABLE setup.',
  ].join('\r\n'));
  }
  console.log(`${online ? 'MATLAB Online' : 'Windows MATLAB'} lab exported to ${output}`);
} finally { await rm(temporary, { recursive: true, force: true }); }
