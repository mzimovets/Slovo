const TURN_DURATION = 850;
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

// As in the Sobor reader, the fold is the perpendicular bisector between
// the stationary corner and the point where it is being dragged.
function foldGeometry(width,height,cornerY,x,y) {
  const dx = width - x;
  const dy = cornerY - y;
  const length = Math.hypot(dx,dy);
  if (length < 1) return null;
  const nx = dx / length, ny = dy / length;
  const mx = (width + x) / 2, my = (cornerY + y) / 2;
  const rectangle = [[0,0],[width,0],[width,height],[0,height]];
  function clip(sign) {
    const points = [];
    rectangle.forEach((point,index) => {
      const next = rectangle[(index + 1) % rectangle.length];
      const a = ((point[0] - mx) * nx + (point[1] - my) * ny) * sign;
      const b = ((next[0] - mx) * nx + (next[1] - my) * ny) * sign;
      if (a >= 0) points.push(point);
      if ((a >= 0) !== (b >= 0)) {
        const amount = a / (a - b);
        points.push([point[0] + (next[0] - point[0]) * amount,point[1] + (next[1] - point[1]) * amount]);
      }
    });
    return `polygon(${(points.length > 2 ? points : [[0,0],[0,0],[0,0]]).map(([px,py]) => `${px}px ${py}px`).join(',')})`;
  }
  const dot = 2 * (mx * nx + my * ny);
  return {
    front:clip(-1), back:clip(1),
    reflection:`matrix(${1 - 2*nx*nx},${-2*nx*ny},${-2*nx*ny},${1 - 2*ny*ny},${dot*nx},${dot*ny})`,
    shade:`translate(${mx}px,${my}px) rotate(${Math.atan2(ny,nx)}rad)`
  };
}

function layer(className) {
  const node = document.createElement('div');
  node.className = className;
  return node;
}

export class PageFold {
  constructor(stage,top,under,direction,cornerY) {
    this.width = stage.clientWidth;
    this.height = stage.clientHeight;
    this.direction = direction;
    this.cornerY = cornerY;
    this.root = layer('page-fold');
    this.root.setAttribute('aria-hidden','true');
    this.root.inert = true;
    const surface = layer('fold-under');
    this.front = layer('fold-front');
    const shadow = layer('fold-flap-shadow');
    this.flap = layer('fold-flap');

    const print = top.cloneNode(true);
    print.classList.add('fold-print');
    const topScroll = top.querySelector('.page-content').scrollTop;
    const underScroll = under.querySelector('.page-content').scrollTop;
    this.shades = ['under','front','back'].map(name => layer(`fold-shade fold-shade-${name}`));
    surface.append(under,this.shades[0]);
    this.front.append(top,this.shades[1]);
    this.flap.append(print,this.shades[2]);
    shadow.append(this.flap);
    this.root.append(surface,this.front,shadow);
    stage.append(this.root);
    top.querySelector('.page-content').scrollTop = topScroll;
    print.querySelector('.page-content').scrollTop = topScroll;
    under.querySelector('.page-content').scrollTop = underScroll;
    this.update(direction * this.width,cornerY);
  }

  drag(dx,dy) {
    const across = this.direction > 0 ? Math.min(0,dx) : Math.max(0,dx);
    this.update(clamp(this.direction * this.width + across * 1.7,-this.width,this.width),
      this.cornerY + clamp(dy,-this.height,this.height));
  }

  get progress() {
    return (this.width - this.direction * this.x) / (2 * this.width);
  }

  update(x,y) {
    this.x = x;
    this.y = y;
    const geometry = foldGeometry(this.width,this.height,this.cornerY,x,y);
    this.flap.hidden = !geometry;
    this.shades.forEach(shade => {
      shade.hidden = !geometry;
      if (geometry) shade.style.transform = geometry.shade;
    });
    this.front.style.clipPath = geometry?.front || 'none';
    if (!geometry) return;
    this.flap.style.clipPath = geometry.back;
    this.flap.style.transform = geometry.reflection;
  }

  settle(complete,lift = 0) {
    const startX = this.x, startY = this.y;
    const endX = (complete ? -this.direction : this.direction) * this.width;
    const distance = Math.abs(endX - startX) / (2 * this.width);
    const duration = TURN_DURATION * Math.max(.35,distance);
    return new Promise(resolve => {
      this.resolve = resolve;
      const start = performance.now();
      const step = now => {
        const elapsed = Math.min(1,(now - start) / duration);
        const ease = 1 - (1 - elapsed) ** 3;
        this.update(startX + (endX - startX) * ease,
          startY + (this.cornerY - startY) * ease - Math.sin(Math.PI * ease) * lift);
        if (elapsed < 1) this.frame = requestAnimationFrame(step);
        else {
          this.resolve = null;
          resolve();
        }
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  remove() {
    cancelAnimationFrame(this.frame);
    this.root.remove();
    this.resolve?.();
    this.resolve = null;
  }
}
