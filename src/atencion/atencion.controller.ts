import { Request, Response } from "express";
import { orm } from "../shared/orm.js";
import { handleControllerError } from "../shared/errorHandler.js";
import { Atencion } from "./atencion.entity.js";
import { Persona } from "../persona/persona.entity.js";
import { resolverIdPersonaObjetivo } from "../persona/ownership.js";
import { Bloque } from "../bloque/bloque.entity.js";
import { generarBloques } from "../bloque/bloque.controller.js";
import { AtSer } from "../atencion-servicio/atSer.entity.js";
import { Servicio } from "../servicio/servicio.entity.js";
import { DateTime } from "luxon";
import { sendDiscountMail, sendVisitPreparationMail } from "../mailer.js";
import { Descuento } from "../descuento/descuento.entity.js";
import { calcularDescuentosDesbloqueados } from "../descuento/validarDescuento.js";
import { validarUsuarioLogueado } from './validarTurnosHoy.js';
import { obtenerBloquesEnRango, validarBloquesDisponibles } from "./validarDisponibilidad.js";
import { cancelarAtencionYLiberarBloques } from "./cancelacion.js";

const em = orm.em;

class ReservaHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function crearAtencion(req: Request, res: Response) {
  try {
    const { clienteId, peluqueroId, fecha, horaInicio, duracion, servicios, aplicarDescuento } = req.body;

    const objetivo = resolverIdPersonaObjetivo(req.user, clienteId);
    if (!objetivo.ok) {
      return res.status(objetivo.status).json({ message: objetivo.message });
    }

    const duracionNum = Number(duracion);
    const horaInicioDate = new Date(`${fecha}T${horaInicio}:00`);
    const horaFinDate = new Date(horaInicioDate.getTime() + duracionNum * 60000);
    if (
      !fecha ||
      !horaInicio ||
      !Number.isFinite(duracionNum) ||
      duracionNum <= 0 ||
      Number.isNaN(horaInicioDate.getTime())
    ) {
      return res.status(400).json({ message: "Fecha, hora de inicio o duración inválida." });
    }

    const horaInicioStr = horaInicioDate.toTimeString().slice(0, 5);
    const horaFinStr = horaFinDate.toTimeString().slice(0, 5);
    const bloquesDia = generarBloques(fecha);
    const bloquesEsperados = obtenerBloquesEnRango(bloquesDia, horaInicioStr, horaFinStr);
    if (bloquesEsperados.length === 0) {
      return res.status(400).json({ message: "El horario solicitado no corresponde a bloques válidos." });
    }

    const fechaDia = new Date(`${fecha}T00:00:00`);
    let emailPreparacion: string | null = null;

    const atencionId = await em.transactional(async (txEm) => {
      const cliente = await txEm.findOneOrFail(Persona, { idPersona: objetivo.idPersona });
      const peluquero = await txEm.findOneOrFail(Persona, { idPersona: peluqueroId });

      // --- LÓGICA DE BLOQUES (GENERACIÓN Y VERIFICACIÓN DE DISPONIBILIDAD) ---
      const existentesDia = await txEm.find(Bloque, {
        fecha: fechaDia,
        peluquero: { idPersona: peluqueroId },
      });
      const horasExistentes = new Set(existentesDia.map((b) => b.horaInicio));
      for (const b of bloquesDia) {
        if (!horasExistentes.has(b.hora_inicio)) {
          const bloque = txEm.create(Bloque, {
            fecha: fechaDia,
            horaInicio: b.hora_inicio,
            horaFin: b.hora_fin,
            peluquero,
            estado: "libre",
            atencion: null,
          });
          txEm.persist(bloque);
        }
      }
      await txEm.flush();

      const bloquesOcupar = await txEm.find(Bloque, {
        fecha: fechaDia,
        peluquero: { idPersona: peluqueroId },
        horaInicio: { $gte: horaInicioStr },
        horaFin: { $lte: horaFinStr },
      });

      const validacion = validarBloquesDisponibles(bloquesEsperados, bloquesOcupar);
      if (!validacion.valido) {
        throw new ReservaHttpError(validacion.status, validacion.message);
      }

      // --- LÓGICA DE DESCUENTO ---
      let porcentajeDescuento: number | null = null;
      if (aplicarDescuento === true) {
        const desbloqueados = await obtenerDescuentos(cliente, true);
        if (desbloqueados.length > 0) {
          porcentajeDescuento = Math.max(...desbloqueados);
        }
      }

      const atencion = txEm.create(Atencion, {
        cliente,
        peluquero,
        fecha: fechaDia,
        horaInicio: horaInicioDate,
        horaFin: horaFinDate,
        estado: "pendiente",
        descripcion: "",
        porcentajeDescuento,
      });

      await txEm.persistAndFlush(atencion);

      // --- LÓGICA DE SERVICIOS ---
      if (Array.isArray(servicios)) {
        let requierePreparacion = false;
        for (const codServicio of servicios) {
          const servicio = await txEm.findOneOrFail(Servicio, { codServicio });
          const atSer = new AtSer();
          atSer.atencion = atencion;
          atSer.servicio = servicio;
          atencion.atencionServicios.add(atSer);
          if (servicio.requiereTono) {
            requierePreparacion = true;
          }
        }
        await txEm.persistAndFlush(atencion);
        if (requierePreparacion) {
          emailPreparacion = cliente.email;
        }
      }

      // Actualización condicional atómica para evitar condiciones de carrera
      const idsBloques = bloquesOcupar.map((b) => b.id);
      const actualizados = await txEm.nativeUpdate(
        Bloque,
        { id: { $in: idsBloques }, estado: "libre" },
        { estado: "ocupado", atencion }
      );
      if (actualizados !== bloquesEsperados.length) {
        throw new ReservaHttpError(409, "El horario seleccionado acaba de ser ocupado.");
      }

      return atencion.idAtencion!;
    });

    if (emailPreparacion) {
      await sendVisitPreparationMail(emailPreparacion);
    }

    const atencionConServicios = await em.findOneOrFail(
      Atencion,
      { idAtencion: atencionId },
      { populate: ["cliente", "peluquero", "atencionServicios", "atencionServicios.servicio"] }
    );

    return res.status(201).json({
      message: "Atención creada con éxito",
      atencion: atencionConServicios
    });
  } catch (err) {
    if (err instanceof ReservaHttpError) {
      return res.status(err.status).json({ message: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: "Error al crear atención" });
  }
}

export async function atencionesPendientes(req: Request, res: Response) {
  try {
    const idPersona = req.user?.id;
    if (!idPersona) {
      return res.status(401).json({ message: "No se encontró el peluquero logueado" });
    }
    const peluquero = await em.findOneOrFail(Persona, { idPersona, type: "peluquero" });
    const atenciones = await em.find(
      Atencion,
      { peluquero, estado: "pendiente" },
      { populate: ["atencionServicios", "atencionServicios.servicio", "peluquero", "cliente"] }
    );

    res.status(200).json({ message: "Se encontraron todas las atenciones pendientes", data: atenciones });
  } catch (error: any) {
    return handleControllerError(res, error);
  }
}

export async function cancelarAtencion(req: Request, res: Response) {
  try {

    const idAtencionString = req.params.idAtencion as string;
    const idAtencion = parseInt(idAtencionString, 10);

    if (isNaN(idAtencion) || idAtencion <= 0) {
      return res.status(400).json({ message: "ID de Atención no válido." });
    }

    const atencion = await em.findOneOrFail(Atencion, { idAtencion });

    if (atencion.estado !== "pendiente") {
      return res.status(409).json({ message: "Solo se pueden cancelar atenciones pendientes." });
    }

    await cancelarAtencionYLiberarBloques(em, atencion);
    await em.flush();

    return res.status(200).json({
      message: `Atención ${idAtencion} cancelada exitosamente.`,
      idAtencion: atencion.idAtencion
    });

  } catch (error: any) {
    return handleControllerError(res, error);
  }
}

export async function finalizarAtencion(req: Request, res: Response) {
  try {
    const idAtencion = parseInt(req.params.idAtencion as string, 10);
    const { descripcion } = req.body as { descripcion?: string };

    if (isNaN(idAtencion) || idAtencion <= 0) {
      return res.status(400).json({ message: "ID de Atención no válido." });
    }

    const atencion = await em.findOneOrFail(Atencion, { idAtencion }, { populate: ['cliente'] });

    atencion.estado = "finalizado";
    if (descripcion) {
      atencion.descripcion = descripcion;
    }

    await em.persistAndFlush(atencion);

    const cliente = atencion.cliente;

    const desbloqueados: number[] = await obtenerDescuentos(cliente);

    if (desbloqueados.length > 0) {
      await sendDiscountMail(cliente.email, desbloqueados);
    }

    return res.status(200).json({
      message: `Atención ${idAtencion} registrada como finalizada.`
    });

  } catch (error: any) {
    return res.status(500).json({ message: "Error al finalizar atención" });
  }
}

async function obtenerDescuentos(cliente:Persona, validarPendientes: boolean = false) {
  if (validarPendientes) {
    const pendientes = await em.count(Atencion, { cliente, estado: "pendiente" });
    if (pendientes > 0) {
      return []; 
    }
  }
  const totalAtenciones = await em.count(Atencion, { cliente, estado: "finalizado" });
  const descuentos = await em.find(Descuento, { estado: true });

  return calcularDescuentosDesbloqueados(totalAtenciones, descuentos);
}

function mapAtencionesCliente(atenciones: Atencion[]) {
  return atenciones.map(a => ({
    idAtencion: a.idAtencion,
    fecha: a.fecha,
    horaInicio: a.horaInicio,
    horaFin: a.horaFin,
    estado: a.estado,
    porcentajeDescuento: a.porcentajeDescuento ?? null,
    peluquero: {
      idPersona: a.peluquero.idPersona,
      nombre: a.peluquero.nombre,
      apellido: a.peluquero.apellido,
    },
    atencionServicios: a.atencionServicios.getItems().map(as => ({
      idAtSer: as.idAtSer,
      servicio: as.servicio
    }))
  }));
}

export async function getHistoricoByCliente(req: Request, res: Response) {
  try {
    const objetivo = resolverIdPersonaObjetivo(req.user, req.params.idPersona);
    if (!objetivo.ok) {
      return res.status(objetivo.status).json({ message: objetivo.message });
    }

    const atenciones = await em.find(
      Atencion,
      { cliente: { idPersona: objetivo.idPersona }, estado: { $in: ["finalizado", "cancelado"] } },
      {
        populate: [
          "peluquero",
          "atencionServicios",
          "atencionServicios.servicio"
        ],
        orderBy: { fecha: "DESC" }
      }
    );

    res.json(mapAtencionesCliente(atenciones));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al obtener el histórico de atenciones" });
  }
}


export async function getPendientesByCliente(req: Request, res: Response) {
  try {
    const objetivo = resolverIdPersonaObjetivo(req.user, req.params.idPersona);
    if (!objetivo.ok) {
      return res.status(objetivo.status).json({ message: objetivo.message });
    }

    const atenciones = await em.find(
      Atencion,
      { cliente: { idPersona: objetivo.idPersona }, estado: "pendiente" },
      {
        populate: [
          "peluquero",
          "atencionServicios",
          "atencionServicios.servicio"
        ]
      }
    );

    res.json(mapAtencionesCliente(atenciones));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al obtener las atenciones pendientes" });
  }
}

export async function atencionesPendientesHoy(req: Request, res: Response) {
  try {
    const idPersona = req.user?.id;   // Obtener el id del peluquero desde el token
    if (!idPersona) {
      return res.status(401).json({ message: "No se encontró el peluquero logueado" });
    }
    const peluquero = await em.findOneOrFail(Persona, { idPersona, type: "peluquero" });
    const hoy = DateTime.now().setZone("America/Argentina/Buenos_Aires").startOf("day").toJSDate();
    const manana = DateTime.now().setZone("America/Argentina/Buenos_Aires").endOf("day").toJSDate();
    const atenciones = await em.find(
      Atencion,
      {
        peluquero: { idPersona: peluquero.idPersona },
        estado: "pendiente",
        horaInicio: { $gte: hoy, $lt: manana },
      },
      {
        populate: ["cliente", "atencionServicios", "atencionServicios.servicio"],
      }
    );
    res.status(200).json({ count: atenciones.length });
  } catch (err: any) {
    return handleControllerError(res, err);
  }
}

export async function atencionesCompletadasHoy(req: Request, res: Response) {
  try {
    const idPersona = req.user?.id;
    if (!idPersona) return res.status(401).json({ message: "No se encontró el peluquero logueado" });

    const peluquero = await em.findOneOrFail(Persona, { idPersona, type: "peluquero" });

    const hoy = DateTime.now().setZone("America/Argentina/Buenos_Aires").startOf("day").toJSDate();
    const manana = DateTime.now().setZone("America/Argentina/Buenos_Aires").endOf("day").toJSDate();

    const atenciones = await em.find(
      Atencion,
      {
        peluquero: { idPersona: peluquero.idPersona },
        estado: "finalizado",
        horaInicio: { $gte: hoy, $lt: manana },
      },
      { populate: ["cliente", "atencionServicios", "atencionServicios.servicio"] }
    );

    res.status(200).json({ count: atenciones.length });
  } catch (err: any) {
    return handleControllerError(res, err);
  }
}

export async function gananciasHoy(req: Request, res: Response) {
  try {
    const idPersona = req.user?.id;
    if (!idPersona) return res.status(401).json({ message: "No se encontró el peluquero logueado" });

    const peluquero = await em.findOneOrFail(Persona, { idPersona, type: "peluquero" });

    const hoy = DateTime.now().setZone("America/Argentina/Buenos_Aires").startOf("day").toJSDate();
    const manana = DateTime.now().setZone("America/Argentina/Buenos_Aires").endOf("day").toJSDate();

    const atenciones = await em.find(
      Atencion,
      {
        peluquero: { idPersona: peluquero.idPersona },
        estado: "finalizado",
        horaInicio: { $gte: hoy, $lt: manana },
      },
      { populate: ["atencionServicios", "atencionServicios.servicio"] }
    );

    let total = 0;
    for (const at of atenciones) {
      let subtotal = 0;
      for (const atSer of at.atencionServicios.getItems()) {
        const servicio = atSer.servicio;
        if (servicio?.precio) subtotal += Number(servicio.precio);
      }
      if (at.porcentajeDescuento) {
        subtotal -= subtotal * at.porcentajeDescuento / 100;
      }
      total += subtotal;
    }

    res.status(200).json({ total });
  } catch (err: any) {
    return handleControllerError(res, err);
  }
}

export async function turnosHoy(req: Request, res: Response) {
  try {
    // const idPersona = req.user?.id;
    // if (!idPersona) return res.status(401).json({ message: "No se encontró el peluquero logueado" });

    const validacion = validarUsuarioLogueado(req.user);
    if (!validacion.valido) {
      return res.status(validacion.status).json({ message: validacion.message });
    }
    const idPersona = validacion.valido ? req.user!.id : 0;


    const peluquero = await em.findOneOrFail(Persona, { idPersona, type: "peluquero" });

    const hoy = DateTime.now().setZone("America/Argentina/Buenos_Aires").startOf("day").toJSDate();
    const manana = DateTime.now().setZone("America/Argentina/Buenos_Aires").endOf("day").toJSDate();
    const servicioFiltro = req.query.servicio ? Number(req.query.servicio): undefined;
    const soloColor = req.query.color === "true";

    // 🔹 Filtros base
    const filtros: any = {
      peluquero: { idPersona: peluquero.idPersona },
      estado: "pendiente",
      horaInicio: { $gte: hoy, $lt: manana },
    };

    // 🔹 Filtro por servicio (solo si viene)
    const filtroServicio: any = {};
    if (servicioFiltro) {
      filtroServicio.codServicio = servicioFiltro;
    }
    if (soloColor) {
      filtroServicio.requiereTono = true;
    }
    if (Object.keys(filtroServicio).length > 0) {
      filtros.atencionServicios = { servicio: filtroServicio };
    }

    const atenciones = await em.find(
      Atencion, filtros,
      {
      populate: [
        "cliente",
        "atencionServicios",
        "atencionServicios.servicio",
      ],
      orderBy: { horaInicio: "ASC" },
    });

    const result = atenciones.map(a => ({
      hora: DateTime.fromJSDate(a.horaInicio).setZone("America/Argentina/Buenos_Aires").toFormat("HH:mm"),
      cliente: `${a.cliente.nombre} ${a.cliente.apellido}`,
      servicios: a.atencionServicios.getItems().map(as => as.servicio?.nombreServicio ?? "Sin nombre").join(", "),
      requiereColor: a.atencionServicios.getItems().some(as => as.servicio?.requiereTono === true)
    }));

    res.status(200).json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error al obtener turnos del día" });
  }
}

export async function verificarDescuentoCliente(req: Request, res: Response) {
  try {
    const objetivo = resolverIdPersonaObjetivo(req.user, req.params.idPersona);
    if (!objetivo.ok) {
      return res.status(objetivo.status).json({ message: objetivo.message });
    }
    const servicios = req.body.servicios; 
    if (!Array.isArray(servicios)) {
      return res.status(400).json({ message: "Servicios requeridos" });
    }

    const cliente = await em.findOneOrFail(Persona, { idPersona: objetivo.idPersona });

    const desbloqueados: number[] = await obtenerDescuentos(cliente, true);

    let subtotal = 0;
    for (const codServicio of servicios) {
      const servicio = await em.findOneOrFail(Servicio, { codServicio });
      subtotal += servicio.precio;
    }

    let precioFinal = subtotal;
    let maxDescuento = null;
    if (desbloqueados.length > 0) {
      // si hay varios descuentos, aplico solo el de mayor valor.
      maxDescuento = Math.max(...desbloqueados);
      precioFinal -= (subtotal * maxDescuento / 100);
    }

    return res.status(200).json({
      aplicaDescuento: maxDescuento !== null,
      porcentaje: maxDescuento,
      subtotal,
      precioTotal: precioFinal
    });
    
   
    // if (descuentoParaAplicar) {
    //   return res.status(200).json({
    //     aplicaDescuento: true,
    //     descuento: descuentoParaAplicar
    //   });
    // }

    // // Si no aplica, calculamos cuánto falta para el descuento más cercano
    // // (Opcional, pero sirve para darle feedback al usuario en el front)
    // return res.status(200).json({
    //   aplicaDescuento: false,
    //   descuento: null,
    //   visitasActuales: totalFinalizadas
    // });

  } catch (error: any) {
    return handleControllerError(res, error);
  }
}