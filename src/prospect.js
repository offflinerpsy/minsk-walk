import { kupalaMuseum } from './additions/kupala-museum.js'
import { postOffice } from './additions/post-office.js'
import { squares } from './squares.js'
import { stationModels } from './station.js'
import { avenueModels } from './avenue.js'
export const prospect = [...stationModels, ...avenueModels, postOffice, kupalaMuseum, ...squares]
