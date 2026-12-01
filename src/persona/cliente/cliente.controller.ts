import { Request, Response, NextFunction } from 'express'
import { orm } from '../../shared/orm.js'
import { handleControllerError } from '../../shared/errorHandler.js'
import { Persona } from '../persona.entity.js'
import bcrypt from 'bcrypt';

const em = orm.em

function sanitizeClienteInput(
  req: Request,
  res: Response,
  next: NextFunction
) {
  req.body.sanitizedInput = {
    dni: req.body.dni,
    clave: req.body.clave,
    nombre: req.body.nombre,
    apellido: req.body.apellido,
    telefono: req.body.telefono,
    email: req.body.email,
    type: 'cliente'
  }
  

  Object.keys(req.body.sanitizedInput).forEach((key) => {
    if (req.body.sanitizedInput[key] === undefined) {
      delete req.body.sanitizedInput[key]
    }
  })
  next()
}

function soloPropioPerfil(req: Request, res: Response, next: NextFunction) {
  if (req.user?.type === 'cliente' && req.user.id !== Number(req.params.idPersona)) {
    return res.status(403).json({ message: 'Acceso denegado' })
  }
  next()
}

async function findAll(req: Request, res: Response) {
  try {
    const clientes = await em.find(Persona, { type: 'cliente', activo: true })
    res.status(200).json({ message: 'found all clientes', data: clientes })
  } catch (error: any) {
    return handleControllerError(res, error)
  }
}

async function findOne(req: Request, res: Response) {
  try {
    const idPersona = Number.parseInt(req.params.idPersona as string)
    const cliente = await em.findOne(Persona, { idPersona, type: 'cliente', activo: true })
    if (!cliente) {
      return res.status(404).json({ message: 'cliente not found' })
    }
    res.status(200).json({ message: 'found cliente', data: cliente })
  } catch (error: any) {
    return handleControllerError(res, error)
  }
}

async function add(req: Request, res: Response) {
  try {
    const hashedPassword = await bcrypt.hash(req.body.sanitizedInput.clave, 10);
    req.body.sanitizedInput.clave = hashedPassword;

    const cliente = em.create(Persona, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({ message: 'cliente created', data: cliente })
  } catch (error: any) {
    return handleControllerError(res, error)
  }
}

async function update(req: Request, res: Response) {
  try {
    const idPersona = Number.parseInt(req.params.idPersona as string)
    const clienteToUpdate = await em.findOne(Persona, { idPersona, type: 'cliente', activo: true })
    if (!clienteToUpdate) {
      return res.status(404).json({ message: 'cliente not found' })
    }
    if (req.body.sanitizedInput.clave) {
      req.body.sanitizedInput.clave = await bcrypt.hash(req.body.sanitizedInput.clave, 10);
    }
    em.assign(clienteToUpdate, req.body.sanitizedInput)
    await em.flush()
    res
      .status(200)
      .json({ message: 'cliente updated', data: clienteToUpdate })
  } catch (error: any) {
    return handleControllerError(res, error)
  }
}

async function remove(req: Request, res: Response) {
  try {
    const idPersona = Number.parseInt(req.params.idPersona as string)
    const cliente = await em.findOne(Persona, { idPersona, type: 'cliente', activo: true })
    if (!cliente) {
      return res.status(404).json({ message: 'cliente not found' })
    }
    cliente.activo = false
    await em.flush()
    res.status(200).send({ message: 'cliente deleted' })
  } catch (error: any) {
    return handleControllerError(res, error)
  }
}

export { sanitizeClienteInput, soloPropioPerfil, findAll, findOne, add, update, remove }
