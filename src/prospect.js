import { kupalaTheatre } from './additions/kupala-theatre.js'
import { postOffice } from './additions/post-office.js'
import { squares } from './squares.js'
import { stationModels } from './station.js'
import { avenueModels } from './avenue.js'
export const prospect = [...stationModels, ...avenueModels, postOffice, kupalaTheatre, ...squares]
