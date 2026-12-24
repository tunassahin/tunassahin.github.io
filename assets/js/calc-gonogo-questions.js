/* Written by tools/gonogo_questions.py from the example files of go-no-go. */
window.GoNoGoQuestions = [
 [
  "shaft-diameter",
  "Shaft diameter",
  "question: A solid steel shaft transmits 7.5 kW at 960 rpm and carries a bending moment of 210 N*m\n  at its critical section. The material yield strength is 420 MPa. Using the distortion-energy\n  (von Mises) theory with a static safety factor of 2.5, find the minimum shaft diameter in mm.\ngiven:\n  P = 7500          # W\n  rpm = 960\n  M = 210           # N*m, bending moment\n  Sy = 420          # MPa, fixed\n  n = 2.5           # safety factor\nsteps:\n  T = P/(2*pi*rpm/60)\n  s = sqrt(4*M^2 + 3*T^2)\n  d = 1000*(16*n*s/(pi*1e6*Sy))^(1/3)\nanswer: d, mm\ntolerance: 1 %\n\nwrong: maximum shear stress instead of von Mises\n  s = sqrt(4*M^2 + 4*T^2)\nwrong: torsion left out\n  s = 2*M\nwrong: bending left out\n  s = sqrt(3)*T\n"
 ],
 [
  "vessel-wall",
  "Wall of a pressure vessel",
  "question: A thin-walled cylindrical air receiver of 800 mm internal diameter operates at 2.0 MPa\n  gauge. The steel yields at 250 MPa and a safety factor of 3 on yield is required. Ignoring\n  corrosion allowance and weld efficiency, what is the minimum wall thickness in mm?\ngiven:\n  p = 2             # MPa\n  D = 800           # mm, internal\n  Sy = 250          # MPa, fixed\n  n = 3             # safety factor\nsteps:\n  S = Sy/n\n  t = p*D/(2*S)\nanswer: t, mm\ntolerance: 1 %\n\nright: mean diameter instead of the internal one\n  t = p*D/(2*S - p)\nright: ASME formula with the 0.6 p term\n  t = p*(D/2)/(S - 0.6*p)\nwrong: diameter used as radius\n  t = p*D/S\nwrong: stress along the axis instead of the hoop stress\n  t = p*D/(4*S)\n"
 ],
 [
  "beam-one-metre",
  "Cantilever, 1 m long",
  "question: A steel bar (E = 210 GPa) with a 20 mm x 40 mm section, upright, is clamped at one end and\n  sticks out 1 m. A 200 N load hangs from its tip. How far does the tip move down, in mm?\ngiven:\n  F = 200           # N\n  L = 1             # m\n  E = 210e9         # Pa, fixed\n  b = 0.02          # m\n  h = 0.04          # m\nsteps:\n  I = b*h^3/12\n  y = 1000*F*L^3/(3*E*I)\nanswer: y, mm\ntolerance: 2 %\n\nwrong: load spread over the length instead of at the tip\n  y = 1000*(F/L)*L^4/(8*E*I)\nwrong: beam on two supports, load in the middle\n  y = 1000*F*L^3/(48*E*I)\nwrong: bar lying flat\n  I = h*b^3/12\n"
 ],
 [
  "heat-exchanger",
  "Heat exchanger area",
  "question: Oil cools from 80 C to 50 C in a counterflow heat exchanger while water warms from 20 C to\n  45 C. The heat duty is 30 kW and the overall coefficient is 400 W/m^2*K. Using the log-mean\n  temperature difference, what area is needed in m^2?\ngiven:\n  Q = 30000         # W\n  U = 400           # W/m2/K\n  Thi = 80          # C, oil in\n  Tho = 50          # C, oil out\n  Tci = 20          # C, water in\n  Tco = 45          # C, water out\nsteps:\n  d1 = Thi - Tco\n  d2 = Tho - Tci\n  dT = (d1 - d2)/ln(d1/d2)\n  A = Q/(U*dT)\nanswer: A, m^2\ntolerance: 2 %\n\nwrong: plain average instead of the log mean\n  dT = (d1 + d2)/2\nwrong: treated as parallel flow\n  d1 = Thi - Tci\n  d2 = Tho - Tco\n"
 ],
 [
  "pipe-pressure-drop",
  "Pressure drop in a pipe",
  "question: Water (density 998 kg/m^3, viscosity 0.001 Pa*s) flows at 2 m/s through 50 m of steel pipe\n  with an inside diameter of 50 mm and a roughness of 0.045 mm. What is the pressure drop in kPa?\ngiven:\n  rho = 998         # kg/m3, fixed\n  mu = 0.001        # Pa*s, fixed\n  v = 2             # m/s\n  L = 50            # m\n  D = 0.05          # m\n  e = 0.045e-3      # m, roughness, fixed\nsteps:\n  Re = rho*v*D/mu\n  x = -1.8*ln((e/D/3.7)^1.11 + 6.9/Re)/ln(10)\n  f = 1/x^2\n  dp = f*L/D*rho*v^2/2/1000\nanswer: dp, kPa\ntolerance: 1 %\n\nright: Swamee-Jain instead of Haaland\n  x = -2*ln(e/D/3.7 + 5.74/Re^0.9)/ln(10)\nright: Colebrook, solved by iteration\n  x1 = -2*ln(e/D/3.7 + 2.51/Re*7)/ln(10)\n  x2 = -2*ln(e/D/3.7 + 2.51/Re*x1)/ln(10)\n  x3 = -2*ln(e/D/3.7 + 2.51/Re*x2)/ln(10)\n  x = -2*ln(e/D/3.7 + 2.51/Re*x3)/ln(10)\nwrong: smooth pipe (Blasius)\n  f = 0.316/Re^0.25\nwrong: laminar formula\n  f = 64/Re\nwrong: Fanning factor in the Darcy formula\n  f = 1/(4*x^2)\n"
 ],
 [
  "tube-torsion",
  "Torsion of a thin tube",
  "question: A steel tube with an outside diameter of 50 mm and a wall of 2 mm carries a torque of\n  400 N*m. What is the largest shear stress in MPa?\ngiven:\n  T = 400           # N*m\n  Do = 50           # mm\n  w = 2             # mm, wall\nsteps:\n  Di = Do - 2*w\n  J = pi*(Do^4 - Di^4)/32\n  tau = 1000*T*(Do/2)/J\nanswer: tau, MPa\ntolerance: 2 %\n\nright: thin-wall formula with the mean radius\n  tau = 1000*T/(2*pi*((Do - w)/2)^2*w)\nwrong: solid bar\n  J = pi*Do^4/32\nwrong: wall subtracted once\n  Di = Do - w\n"
 ],
 [
  "bolt-torque",
  "Bolt torque",
  "question: An M12 x 1.75 class 8.8 bolt (proof strength 600 MPa) clamps a reusable joint. It is\n  preloaded to 75 % of its proof load and tightened dry with a nut factor K = 0.20. Using the ISO\n  tensile stress area, what tightening torque is required? Give the answer in N*m.\ngiven:\n  D = 12            # mm, fixed\n  p = 1.75          # mm, thread pitch, fixed\n  Sp = 600          # MPa, fixed; ISO 898-1 gives 580 for this size, corrected in the benchmark since\n  K = 0.20\nsteps:\n  At = pi/4*(D - 0.9382*p)^2\n  F = 0.75*At*Sp\n  T = K*F*D/1000\nanswer: T, N*m\ntolerance: 1 %\n\nright: stress area from a table (84.3 mm2)\n  At = 84.3\nwrong: nominal area of the bolt\n  At = pi/4*D^2\nwrong: area at the thread root\n  At = pi/4*(D - 1.2269*p)^2\nwrong: preload of a permanent joint (90 %)\n  F = 0.9*At*Sp\n"
 ],
 [
  "spring-rate",
  "Spring rate",
  "question: A steel compression spring (G = 79.3 GPa) is wound from 2 mm wire with an outside diameter\n  of 20 mm. It has 10 coils in total and squared and ground ends. What is its rate in N/mm?\ngiven:\n  G = 79300         # MPa, fixed\n  d = 2             # mm, wire\n  Do = 20           # mm, outside diameter\n  Nt = 10           # coils in total\nsteps:\n  D = Do - d\n  N = Nt - 2\n  k = d^4*G/(8*D^3*N)\nanswer: k, N/mm\ntolerance: 2 %\n\nwrong: outside diameter used as mean diameter\n  D = Do\nwrong: end coils counted as working coils\n  N = Nt\n"
 ]
];
