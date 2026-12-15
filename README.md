# Well Park

A little 3D scene: a stone well in the middle of a park, three roads around it, cars driving, and traffic lights taking turns at each crossing.

Open `index.html` in a browser (it works offline). Drag to look around, scroll to zoom. Buttons: pause, speed, a close-up of the well, and ride along with a car.

- Each crossing runs green (11 s), yellow (3 s), all red (2 s), then switches roads.
- Cars stop at the line on red, stop on yellow if they can, and queue behind each other.

Built with [three.js](https://threejs.org) (MIT licence). Source in `src/main.js`; `build.sh` bundles it into `index.html`.
