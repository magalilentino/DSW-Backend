import { Request, Response, NextFunction } from 'express'
import { Descuento } from './descuento.entity.js'
import { orm } from '../shared/orm.js'
import { validarCantAtencionNecesaria } from './validarDescuento.js'

const em = orm.em

function sanitizeDescuentoInput(req: Request, res: Response, next: NextFunction) {
  req.body.sanitizedInput = {
    porcentaje: req.body.porcentaje,
    cantAtencionNecesaria: req.body.cantAtencionNecesaria,
    estado: req.body.estado 
  }
  
  Object.keys(req.body.sanitizedInput).forEach((key) => {
    if (req.body.sanitizedInput[key] === undefined) {
      delete req.body.sanitizedInput[key]
    }
  })
  next()
}

async function findAll(req: Request, res: Response) {
  try {
    const descuentos = await em.find(Descuento, {})
    res.status(200).json({ message: 'Se encontraron todos los descuentos', data: descuentos })
  } catch (error: any) {
    res.status(500).json({ message: 'Error al cargar los descuentos'})
  }
}

async function findOne(req: Request, res: Response) {
  try {
    const idDescuento = Number.parseInt(req.params.idDescuento as string) 
    const descuento = await em.findOneOrFail(Descuento, { idDescuento })
    res.status(200).json({ message: 'Descuento encontrado', data: descuento })
  } catch (error: any) {
    res.status(500).json({ message: 'Error al buscar el descuento' })
  }
}

async function add(req: Request, res: Response) {
  try {
    const validacion = validarCantAtencionNecesaria(req.body.sanitizedInput.cantAtencionNecesaria)
    if (!validacion.valido) {
      return res.status(400).json({ message: validacion.message })
    }
    req.body.sanitizedInput.cantAtencionNecesaria = validacion.valor
    const descuento = em.create(Descuento, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({ message: 'Descuento creado correctamente', data: descuento })
  } catch (error: any) {
    res.status(500).json({ message: 'Error al crear el descuento' })
  }
}

async function update(req: Request, res: Response) {
  try {
    if (req.body.sanitizedInput.cantAtencionNecesaria !== undefined) {
      const validacion = validarCantAtencionNecesaria(req.body.sanitizedInput.cantAtencionNecesaria)
      if (!validacion.valido) {
        return res.status(400).json({ message: validacion.message })
      }
      req.body.sanitizedInput.cantAtencionNecesaria = validacion.valor
    }
    const idDescuento = Number.parseInt(req.params.idDescuento as string)
    const descuentoToUpdate = await em.findOneOrFail(Descuento, { idDescuento })
    
    em.assign(descuentoToUpdate, req.body.sanitizedInput)
    await em.flush()
    
    res.status(200).json({ message: 'Descuento actualizado correctamente', data: descuentoToUpdate })
  } catch (error: any) {
    res.status(500).json({ message: 'Error al actualizar el descuento'})
  }
}

async function remove(req: Request, res: Response) {
  try {
    const idDescuento = Number.parseInt(req.params.idDescuento as string)
    const descuento = await em.findOneOrFail(Descuento, { idDescuento })
    await em.removeAndFlush(descuento)
    res.status(200).json({ message: 'Descuento eliminado correctamente' })
  } catch (error: any) {
    res.status(500).json({ message: 'Error al eliminar el descuento' })
  }
}

export { sanitizeDescuentoInput, findAll, findOne, add, update, remove }