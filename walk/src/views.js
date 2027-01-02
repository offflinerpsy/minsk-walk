import { prospectScenery as prospect } from './prospect.js'
import { kupalaMuseum } from './additions/kupala-museum.js'
// [aerial x,z and height, target x,z and height, pedestrian x,z and gaze height]
export const views = {
  'kupala-crossing':[579,225,47,632,295,1,642.447,306.22,.38],
  ...Object.fromEntries(prospect.map((m) => [m.id, m.view])),
  // The combined scene bakes this shared model in blocks.js, not prospect.
  // Keep the accepted city card camera without creating a second model.
  [kupalaMuseum.id]: kupalaMuseum.view,
  'town-hall': [-108, 342, 35, -58, 383, 13, -98, 365, 11],
  'kupala-park': [598,186,24,628.30,139.94,3.5,638.25,154.66,3.1],
  freedom: [-74, 464, 75, -46, 352, 10, -9, 363, 8],
  mary: [-92, 385, 40, -154, 432, 14, -104, 395, 15],
  'gostiny-dvor': [-144, 363, 47, -110, 312, 6, -146, 338, 6],
  'holy-spirit': [-115, 186, 32, -54, 220, 13, -106, 206, 11],
  joseph: [-72, 280, 44, -16, 249, 9, -47, 238, 10],
  vankovich: [241, 262, 34, 201, 217, 6, 217, 234, 4],
  music: [190, 238, 38, 160, 200, 7, 163, 220, 7],
  zybitskaya: [133, 58, 54, 161, 146, 5, 87, 113, 3],
  bogdanovich: [-40, -93, 26, -52.8, -119.1, 5.2, -37.5, -111.9, 5.25],
  trinity: [-214, -28, 47, -95, -136, 6, -147, -74, 5],
  bridge: [-99, -332, 8, -96, -305, 1.25, -73, -297.3, 1.55],
  island: [-58, -257, 48, -152, -322, 6, -126, -313, 6],
  opera: [202, -219, 55, 303, -381, 14, 234, -270, 20],
}
