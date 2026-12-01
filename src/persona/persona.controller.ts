import { NextFunction, Request, Response } from 'express';
import { orm } from '../shared/orm.js';
import { Persona } from './persona.entity.js';
import { resolverIdPersonaObjetivo } from './ownership.js';
import bcrypt from 'bcrypt';
import jwt from "jsonwebtoken";

const em = orm.em

const JWT_SECRET = process.env.JWT_SECRET; 

export function verificarToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ message: "Token no proporcionado" });   
  }
  const token = authHeader.split(" ")[1]; 
  try {
    const decoded = jwt.verify(token,  JWT_SECRET!); 
    if (
      typeof decoded === "object" &&
      "id" in decoded &&
      "type" in decoded &&                    
      "nombre" in decoded
    ) {
      req.user = {
        id: decoded.id as number,
        type: decoded.type as string,
        nombre: decoded.nombre as string,
      };
      next();
    } else {
      return res.status(403).json({ message: "Token inválido o incompleto" });
    }
  } catch (error) {
    return res.status(403).json({ message: "Token inválido o expirado" });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const { email, clave } = req.body;
    if (!email || !clave) {
      return res.status(400).json({ message: 'Faltan datos' });
    } 
    const persona = await em.findOne(Persona, { email, activo: true });
    if (!persona || !(await bcrypt.compare(clave, persona.clave))) { 
      return res.status(401).json({ message: 'Credenciales inválidas' });
    }
  const secret = process.env.JWT_SECRET;
  if (!secret) {
      throw new Error("La clave secreta JWT_SECRET no está configurada.");
  }
  const token = jwt.sign(
      { id: persona.idPersona, type: persona.type, nombre: persona.nombre },
      secret, 
      { expiresIn: '2h' }
  );
    res.status(200).json({
      message: 'Login exitoso',
      token,
      idPersona: persona.idPersona,
      type: persona.type,
      nombre: persona.nombre
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
}

export async function register(req: Request, res: Response) {
  try {
    const { nombre, apellido, dni, email, telefono, clave } = req.body;

    if (!nombre || !apellido || !dni || !email || !telefono || !clave) {
      return res.status(400).json({ message: 'Faltan datos' });
    }

    const existente = await em.findOne(Persona, { email });
    if (existente) return res.status(400).json({ message: 'El email ya está registrado' });

    const hashedPassword = await bcrypt.hash(clave, 10);

    const persona = em.create(Persona, {
      nombre,
      apellido,
      dni,
      email,
      telefono,
      clave: hashedPassword,
      type: 'cliente'
    });
    await em.flush();
    res.status(201).json({ message: 'Usuario registrado', data: { id: persona.idPersona, type: persona.type } });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
}

export async function getPersonaById(req: Request, res: Response) {
  try {
    const objetivo = resolverIdPersonaObjetivo(req.user, req.params.id);
    if (!objetivo.ok) {
      return res.status(objetivo.status).json({ message: objetivo.message });
    }
    const persona = await em.findOne(Persona, { idPersona: objetivo.idPersona, activo: true });
    if (!persona) return res.status(404).json({ message: "Persona no encontrada" });
    res.status(200).json({
      idPersona: persona.idPersona,
      nombre: persona.nombre,
      apellido: persona.apellido,
      dni: persona.dni,
      telefono: persona.telefono,
      email: persona.email,
      type: persona.type,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error al obtener la persona" });
  }
}

export function verificarRol(rolesPermitidos: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "No autenticado" });
    }

    if (!rolesPermitidos.includes(req.user.type)) {
      return res.status(403).json({ message: "Acceso denegado" });
    }

    next();
  };
}