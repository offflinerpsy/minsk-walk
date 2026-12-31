import { circus } from './additions/circus.js'
import { postOffice } from './additions/post-office.js'
import { squares } from './squares.js'
import { stationModels } from './station.js'
import { avenueModels } from './avenue.js'
// A backdrop is observable in a visit without becoming an undeclared tourist stop.
export const prospect = [...stationModels, ...avenueModels, postOffice, ...squares]
export const prospectScenery = [...stationModels, ...avenueModels, postOffice, circus, ...squares]
