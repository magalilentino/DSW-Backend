import { Router } from 'express'
import { ServiciosPorAtencion, findOne } from './atSer.controller.js'
import { verificarRol, verificarToken } from '../persona/persona.controller.js'

export const AtSerRouter = Router()

AtSerRouter.get("/:idAtencion/serviciosPorAtencion", verificarToken, verificarRol(["peluquero", "cliente"]), ServiciosPorAtencion)
AtSerRouter.get('/:idAtSer', verificarToken, verificarRol(["peluquero", "cliente"]), findOne)