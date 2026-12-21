'use strict';

// The same base-two axes as fig:energy. Allow two extra octaves for U = 64.
function createPlateControls($, element) {
  const settings = [
    ['H', 'Appends per copy', 6, 12, n => 2 ** n],
    ['U', 'Value norm bound', 16, 64, n => n],
    ['R', 'Squared radius', 2, 5, n => n ? 'ln ' + 2 ** (n+1) : '1']
  ];
  const state = settings.map(row => row[2]);
  const format = value => Number.isInteger(value) ? value : +value.toPrecision(3);
  let controls, svg;

  function draw() {
    controls.forEach(([input, output], i) => {
      input.value = state[i];
      output.textContent = settings[i][4](state[i]);
      input.setAttribute('aria-valuetext', output.textContent);
    });
    const [x, U, radius] = state;
    const A = U*64, C = U*(radius ? 2 ** (radius+1) : Math.E)/64;
    const factors = [
      ['Dilution', 'blue', '', A, 1],
      ['Probe cost', 'rust', '8 5', 64, .5],
      ['Concentration', 'muted', '1 6', C, 0]
    ];
    const costs = t => factors.map(([, , , start, slope]) => start*2 ** (-slope*t));
    const values = costs(x), peak = Math.max(...values);
    const dominant = factors.filter((_,i) => values[i] === peak).map(f => f[0]).join(' + ');
    const X = t => 64+30*t, Y = y => 264-20*y;
    const dot = (t, f, r, color) =>
      `<circle cx="${X(t)}" cy="${Y(Math.log2(f))}" r="${r}" fill="var(--${color})"/>`;
    function line(x1,y1,x2,y2,color='rule',width=1,dash='') {
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--${color})" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash || 'none'}"/>`;
    }
    const label = (x,y,text,anchor='middle') =>
      `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="var(--ink)">${text}</text>`;
    let plot = '';
    for (let i=0; i<=12; i+=3) {
      plot += line(X(0),Y(i),X(12),Y(i)) + label(X(0)-10,Y(i)+5,2**i,'end');
      plot += label(X(i),Y(0)+25,2**i);
    }
    plot += label(X(6),Y(0)+54,'Appends per copy');
    factors.forEach(([name,color,dash,start,slope],i) => {
      if (start>=1) {
        const y = Math.log2(start), end = slope ? Math.min(12,y/slope) : 12;
        plot += line(X(0),Y(y),X(end),Y(y-slope*end),color,3,dash);
      }
      const y = 30 + i*32;
      plot += line(188,y,218,y,color,3,dash) + label(226,y+6,name,'start');
      plot += label(450,y+6,format(values[i]),'end');
    });

    // A change on the upper envelope must be a pairwise equality.
    // A and C give the same crossover when all three curves meet.
    const changes = [];
    if (U>0) {
      const candidates = U*C <= 64 ? [U*U, (64/C)**2] : [A/C];
      for (const H of new Set(candidates)) {
        if (H<=1 || H>=4096) continue;
        const t = Math.log2(H);
        plot += dot(t,Math.max(...costs(t)),4.5,'ink');
        changes.push(format(H));
      }
    }
    plot += line(X(x),Y(0),X(x),Y(Math.log2(peak)),'ink',1.25,'3 4');
    plot += dot(x,peak,8,'paper') + dot(x,peak,5.5,'ink');
    svg.innerHTML = plot;
    const summary = `${dominant} · factor ${format(peak)} · capped rate ${format(Math.min(1,peak/128))}`;
    const crossings = changes.length ? 'Switch at H ≈ ' + changes.join(' and ') : 'No interior switch';
    const insight = peak >= 128
      ? 'The rate is capped at one. A smaller factor can still leave it capped.'
      : peak === C
        ? 'Concentration sets a floor. A longer probe cannot lower this factor.'
        : x === 12
          ? 'The probe has reached the full prefix length.'
          : U === 0
            ? 'With zero old values, quadrupling the horizon halves the probe cost.'
            : U*C >= 64
              ? 'Dilution gives way directly to concentration. Probe cost never leads alone.'
              : changes.length === 2
                ? 'Increase the value bound to bring the two switches together. The interval where probe cost leads shrinks.'
                : 'Try a value bound of 16 and a squared radius of ln 8 to see all three factors take the lead in turn.';
    $('caption').textContent = summary + '. ' + crossings + '. ' + insight;
    svg.setAttribute('aria-label', factors.map(([name],i) => name + ' ' + format(values[i])).join(', '));
  }

  function show(scene) {
    if (scene !== 'energy') return;
    $('model').closest('figure').classList.add('figure-body');
    $('choices').classList.add('figure-controls');
    $('caption').classList.add('figure-result');
    $('kind').textContent = 'm = 4096 · s = 2 · η = 1/128';
    svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 464 334');
    svg.setAttribute('role','img');
    svg.setAttribute('class','drawing');
    $('model').replaceChildren(svg);
    controls = settings.map(([,name,,max],i) => {
      const input=element('input',''), output=element('output',''), label=element('label','','track');
      input.type='range';
      input.min=0;
      input.max=max;
      input.setAttribute('aria-label',name);
      input.oninput=()=>{ state[i]=input.valueAsNumber; draw(); };
      const variable=element('i','');
      variable.textContent=settings[i][0];
      const title=element('span','');
      title.append(['Appends','Value bound','Squared radius'][i]+' ',variable);
      label.append(title,input,output);
      $('choices').append(label);
      return [input,output];
    });
    draw();
  }
  return {show,save:()=>state.slice(),restore(scene,saved){
    if(scene==='energy' && saved) {
      state.splice(0,3,...saved);
      draw();
    }
  }};
}
