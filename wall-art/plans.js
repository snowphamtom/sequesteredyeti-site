"use strict";
// two pictures written as plans, one shape to a line; the first also teaches Claude the format
const HERON=`{"title":"Heron under the moon"}
{"op":"dome","x":0.66,"y":1.42,"r":0.27,"z":0.035,"h":0.05,"rough":0.10,"grain":9,"m":"snow","t":0.8}
{"op":"mountain","kind":"rock","x":0.2,"y":0.5,"wid":0.9,"tall":0.62,"h":0.05,"haze":0.35}
{"op":"mountain","kind":"rock","x":0.85,"y":0.48,"wid":0.8,"tall":0.44,"h":0.06,"haze":0.2}
{"op":"ring","n":5,"cx":0.45,"cy":0.30,"r":0.0,"item":{"op":"dome","rx":0.30,"ry":0.018,"z":0.008,"h":0.008,"m":"water"}}
{"op":"strand","p":[[0.40,0.24,0.06,0.011],[0.41,0.46,0.07,0.010],[0.445,0.62,0.08,0.012],[0.45,0.74,0.09,0.024]],"m":"gold"}
{"op":"strand","p":[[0.52,0.22,0.05,0.011],[0.515,0.44,0.06,0.010],[0.505,0.60,0.07,0.013],[0.50,0.74,0.08,0.026]],"m":"gold"}
{"op":"strand","p":[[0.40,0.24,0.06,0.009],[0.33,0.215,0.04,0.004]],"m":"gold"}
{"op":"strand","p":[[0.52,0.22,0.05,0.009],[0.45,0.195,0.04,0.004]],"m":"gold"}
{"op":"dome","x":0.50,"y":0.86,"rx":0.205,"ry":0.115,"rot":-24,"z":0.06,"h":0.12,"m":"figure","t":0.7}
{"op":"strand","p":[[0.36,0.92,0.12,0.075],[0.27,1.06,0.14,0.045],[0.33,1.20,0.15,0.034],[0.40,1.31,0.16,0.031],[0.36,1.43,0.17,0.031],[0.28,1.47,0.18,0.036]],"m":"figure","t":0.7,"smooth":14}
{"op":"dome","x":0.265,"y":1.468,"rx":0.056,"ry":0.043,"rot":10,"z":0.17,"h":0.055,"m":"figure","t":0.75}
{"op":"strand","p":[[0.225,1.465,0.20,0.021],[0.13,1.435,0.19,0.011],[0.035,1.405,0.17,0.002]],"m":"gold"}
{"op":"dome","x":0.243,"y":1.482,"r":0.009,"z":0.222,"h":0.010,"m":"wood","gloss":0.9,"t":0}
{"op":"hair","x":0.30,"y":1.49,"rx":0.01,"ry":0.008,"n":9,"angle":12,"spread":26,"len":0.26,"curl":-0.5,"thick":0.006,"z":0.19,"m":"wood"}
{"op":"hair","x":0.35,"y":0.94,"rx":0.03,"ry":0.03,"n":44,"angle":-104,"spread":44,"len":0.24,"curl":0.35,"thick":0.006,"z":0.18,"m":"hair"}
{"op":"ring","n":15,"cx":0.46,"cy":0.94,"r":0.15,"from":-66,"to":-8,"item":{"op":"leaf","len":0.13,"wid":0.032,"z":0.13,"h":0.022,"curl":-0.4,"m":"figure","t":0.4}}
{"op":"ring","n":13,"cx":0.45,"cy":0.95,"r":0.10,"from":-72,"to":6,"item":{"op":"leaf","len":0.10,"wid":0.030,"z":0.165,"h":0.022,"curl":-0.4,"m":"figure","t":0.6}}
{"op":"ring","n":10,"cx":0.44,"cy":0.95,"r":0.055,"from":-80,"to":14,"item":{"op":"leaf","len":0.075,"wid":0.028,"z":0.19,"h":0.02,"curl":-0.4,"m":"figure","t":0.8}}
{"op":"hair","x":0.66,"y":0.78,"rx":0.03,"ry":0.02,"n":26,"angle":-34,"spread":36,"len":0.20,"curl":-0.4,"thick":0.008,"z":0.12,"m":"wood"}
{"op":"hair","x":0.84,"y":0.14,"rx":0.13,"ry":0.05,"n":46,"angle":94,"spread":34,"len":0.95,"curl":0.35,"thick":0.0075,"z":0.10,"lift":0.07,"m":"bamboo"}
{"op":"scatter","n":9,"in":[0.72,0.78,0.98,1.12],"turn":12,"item":{"op":"dome","rx":0.052,"ry":0.017,"rot":84,"z":0.17,"h":0.024,"rough":0.2,"grain":50,"m":"wood"}}
{"op":"hair","x":0.08,"y":0.10,"rx":0.09,"ry":0.04,"n":26,"angle":86,"spread":38,"len":0.62,"curl":-0.4,"thick":0.007,"z":0.08,"lift":0.06,"m":"bamboo"}
{"op":"ring","n":11,"cx":0.20,"cy":0.17,"r":0.055,"squash":0.45,"item":{"op":"leaf","len":0.066,"wid":0.026,"z":0.10,"h":0.028,"curl":0.8,"m":"snow","t":0.9}}
{"op":"ring","n":7,"cx":0.20,"cy":0.185,"r":0.022,"squash":0.7,"item":{"op":"leaf","len":0.042,"wid":0.02,"z":0.13,"h":0.03,"curl":0.8,"m":"snow","t":1}}
{"op":"dome","x":0.62,"y":0.13,"rx":0.13,"ry":0.036,"z":0.04,"h":0.018,"m":"leaf"}
{"op":"dome","x":0.33,"y":0.09,"rx":0.10,"ry":0.028,"z":0.05,"h":0.016,"m":"leaf"}`;
const LION=`{"title":"Lion"}
{"op":"dome","x":0.5,"y":1.05,"rx":0.40,"ry":0.62,"z":-0.04,"h":0.08,"rough":0.5,"grain":7,"m":"hair","t":0.1}
{"op":"ring","n":46,"cx":0.5,"cy":1.10,"r":0.20,"squash":1.25,"item":{"op":"hair","n":7,"angle":0,"spread":50,"len":0.40,"curl":1.1,"thick":0.019,"z":0.03,"lift":-0.01,"rx":0.02,"ry":0.02,"m":"hair","t":0.3}}
{"op":"ring","n":40,"cx":0.5,"cy":1.10,"r":0.17,"squash":1.25,"item":{"op":"hair","n":6,"angle":0,"spread":46,"len":0.27,"curl":1.1,"thick":0.017,"z":0.09,"lift":-0.02,"rx":0.02,"ry":0.02,"m":"hair"}}
{"op":"hair","x":0.5,"y":0.76,"rx":0.14,"ry":0.05,"n":150,"angle":-90,"spread":50,"len":0.60,"curl":0.7,"thick":0.013,"z":0.11,"lift":-0.03,"m":"hair"}
{"op":"dome","x":0.5,"y":1.14,"rx":0.205,"ry":0.265,"z":0.05,"h":0.15,"m":"figure","t":0.6}
{"op":"dome","x":0.5,"y":1.30,"rx":0.15,"ry":0.10,"z":0.10,"h":0.10,"m":"figure","t":0.65}
{"op":"strand","p":[[0.5,1.36,0.14,0.066],[0.5,1.20,0.165,0.062],[0.5,1.07,0.20,0.070]],"m":"figure","t":0.7}
{"op":"mirror","cx":0.5,"items":[
{"op":"dome","x":0.685,"y":1.41,"rx":0.080,"ry":0.078,"rot":-35,"z":0.09,"h":0.06,"m":"figure"},
{"op":"dome","x":0.688,"y":1.403,"rx":0.048,"ry":0.050,"rot":-35,"z":0.128,"h":0.028,"m":"wood","t":0},
{"op":"strand","p":[[0.545,1.205,0.215,0.016],[0.60,1.255,0.205,0.030],[0.675,1.290,0.16,0.016]],"m":"figure","t":0.8},
{"op":"dome","x":0.606,"y":1.205,"rx":0.036,"ry":0.019,"rot":24,"z":0.192,"h":0.022,"m":"gold","gloss":0.9},
{"op":"dome","x":0.604,"y":1.206,"rx":0.011,"ry":0.017,"z":0.208,"h":0.012,"m":"wood","t":-0.3,"gloss":0.9},
{"op":"strand","p":[[0.555,1.172,0.215,0.012],[0.61,1.176,0.205,0.012],[0.66,1.215,0.17,0.008]],"m":"figure"},
{"op":"dome","x":0.625,"y":1.09,"rx":0.075,"ry":0.085,"z":0.12,"h":0.07,"m":"figure"},
{"op":"dome","x":0.562,"y":0.965,"rx":0.092,"ry":0.074,"rot":-18,"z":0.19,"h":0.065,"m":"figure","t":0.85},
{"op":"hair","x":0.60,"y":0.975,"rx":0.03,"ry":0.022,"n":7,"angle":2,"spread":36,"len":0.27,"curl":0.2,"thick":0.0022,"z":0.265,"m":"snow"}]}
{"op":"dome","x":0.5,"y":1.062,"rx":0.078,"ry":0.042,"z":0.245,"h":0.045,"m":"wood","t":0.1,"gloss":0.6}
{"op":"strand","p":[[0.5,1.02,0.272,0.007],[0.5,0.965,0.25,0.006]],"m":"wood","t":0}
{"op":"dome","x":0.5,"y":0.865,"rx":0.090,"ry":0.060,"z":0.17,"h":0.06,"m":"figure"}
{"op":"strand","p":[[0.385,0.865,0.20,0.007],[0.44,0.893,0.235,0.010],[0.5,0.935,0.25,0.009],[0.56,0.893,0.235,0.010],[0.615,0.865,0.20,0.007]],"m":"wood","t":-0.2}
{"op":"hair","x":0.5,"y":1.39,"rx":0.09,"ry":0.03,"n":60,"angle":90,"spread":110,"len":0.24,"curl":0.8,"thick":0.012,"z":0.14,"lift":-0.02,"m":"hair"}
{"op":"hair","x":0.5,"y":0.87,"rx":0.05,"ry":0.015,"n":60,"angle":-90,"spread":40,"len":0.24,"curl":0.5,"thick":0.009,"z":0.20,"lift":-0.02,"m":"hair","t":0.8}`;
// reads whatever has arrived so far: whole objects only, however they are laid out
const readPlan=s=>{ const out=[]; let d=0,st=-1,q=0,e=0; for(let i=0;i<s.length;i++){ const c=s[i]; if(q){ if(e)e=0; else if(c==="\\")e=1; else if(c==='"')q=0; continue; } if(c==='"'){ if(d)q=1; continue; } if(c==="{"){ if(!d)st=i; d++; } else if(c==="}"&&d){ d--; if(!d){ try{ out.push(JSON.parse(s.slice(st,i+1))); }catch{} } } } const head=out.find(o=>o.title&&!o.op); return {sky:head&&head.sky==="hollow"?"hollow":"",title:head&&String(head.title).slice(0,60),items:out.filter(o=>o.op)}; };
const ASK=(idea,change)=>`You are a master relief carver. Design a wall panel carved in marble for a real room: ${JSON.stringify(idea)}.${change?` This is a change to an earlier panel; keep what still fits.\nEARLIER PANEL:\n${change}\n`:""}
You draw it as a list of shapes. A program presses every shape into one height map (the highest shape wins at each point), lights it with one lamp, and makes it marble.

CANVAS: x 0 (left) to 1 (right), y 0 (bottom) to 2 (top): a tall panel, twice as high as wide. z is height off the panel: 0 is the background, 0.28 is the nearest. All sizes are in the same units. rot is in degrees, counterclockwise; 0 points right, 90 up.

SHAPES, one JSON object to a line ("m" is the material: ground wood leaf rock wall water snow figure scale hair birch bamboo gold roof; "t" 0 dark to 1 light; "haze" 0 to 0.9 fades far things):
{"op":"dome","x","y","rx","ry","rot","z","h","rough":0-1,"grain":3-70,"m","t","gloss"}  half an egg: heads, bodies, muscles, fruit, moons, stones
{"op":"strand","p":[[x,y,z,radius],...],"strands":1-16,"twist":0-14,"m"}  smooth tube through 2 or more points: limbs, necks, stems, trunks (strands 7 to 12 makes a gnarled old trunk)
{"op":"scales","p":[[x,y,z,radius],...],"m"}  a scaly body: snakes, fish, dragons
{"op":"leaf","x","y","len","wid","rot","z","h","curl":-1..1,"m"}  centred on x,y; also feathers and petals; len and wid are half sizes
{"op":"foliage","x","y","rx","ry","z","leaf":0.008-0.03,"needles":true|false}  a cushion of leaves
{"op":"hair","x","y","rx","ry","n","angle","spread","len","curl","thick","z","lift","m"}  many flowing locks: manes, beards, grass, reeds, smoke, water spray
{"op":"curl","x","y","r","z","turns","dir":1|-1,"m"}  a spiral: clouds, waves, shells
{"op":"tuft","x","y","r","rot","spread","n","z"}  a fan of needles
{"op":"mountain","kind":"rock"|"karst","x","y" (foot),"wid","tall","h","haze"}
{"op":"block","x","y","wid","tall","rot","z","h","n","windows":true|false,"pillars":true|false}
{"op":"arches","x","y","wid","tall","n","z","h"}  {"op":"roof","x","y","wid","tall","z","h"}  {"op":"pagoda","x","y","wid","floors","z"}
{"op":"falls","x","y","wid","tall","z","h"}  {"op":"boat","x","y","s","z"}
{"op":"stitch","a":[x,y,z],"c":[x,y,z],"b":[x,y,z],"n"}  straight strings from rail a-c to rail c-b that together make a curve
REPEATS: {"op":"ring","n","cx","cy","r","squash","from","to","item":{...}} turns each item outward; {"op":"scatter","n","in":[x0,y0,x1,y1],"turn","item":{...}}; {"op":"mirror","cx":0.5,"items":[...]}; {"op":"group","items":[...]}

HOW TO MAKE IT GOOD
- One large subject that fills most of the panel, clearly readable as a silhouette. Build it from many overlapping parts: big masses first, then planes, then fine detail on top (each layer a little higher in z).
- Real depth: background at z 0 to 0.03 with haze, middle at 0.05 to 0.12, the nearest part at 0.18 to 0.28. Let one part reach out past the edge of the panel.
- Curves, never stiff straight limbs. Balanced but not mirrored, unless it is a face seen from the front.
- Faces: brow ridge, eye sockets, eyelids over the eyeball, nose, lips, cheeks, each its own shape.
- Leave some quiet background. 35 to 90 lines. Use ring, scatter and hair for richness.
- No words or letters, no logos, and nothing sexual. If the idea names a real person or a famous character, carve an original figure that only shares the general subject.

EXAMPLE (for "a heron under the moon"), to show the level of detail:
${HERON}

Answer with the lines only: first {"title":"two to five words"}, then one shape to a line. No other text.`;
