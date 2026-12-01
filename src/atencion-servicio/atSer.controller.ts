import { Request, Response, NextFunction } from 'express'
import { AtSer } from './atSer.entity.js'
import { Atencion } from '../atencion/atencion.entity.js'
import { orm } from '../shared/orm.js'
import { handleControllerError } from '../shared/errorHandler.js'
import { puedeAccederAtencion } from '../persona/ownership.js'

const em = orm.em


export async function findOne (req: Request, res: Response) {
    try {
        const id = Number(req.params.idAtSer);
        
        const atSer = await em.findOneOrFail(AtSer, { idAtSer: id }, {
            populate: ['atencion', 'atencion.cliente'] 
        });

        const acceso = puedeAccederAtencion(req.user, atSer.atencion.cliente?.idPersona);
        if (!acceso.ok) {
            return res.status(acceso.status).json({ message: acceso.message });
        }

        // Devolver la información necesaria, incluyendo el ID de la Atención
        return res.status(200).json({
            idAtSer: atSer.idAtSer,
            // Accedemos al id de la entidad Atención a través de la relación cargada
            idAtencion: atSer.atencion.idAtencion,  
        });

    } catch (error: any) {
        return handleControllerError(res, error);
    }
};


export async function ServiciosPorAtencion(req: Request, res: Response) {
    try {
        const idAtencion = Number.parseInt(req.params.idAtencion as string)
        if (!idAtencion || isNaN(idAtencion)) {
            return res.status(400).json({ message: "ID de atención no válido" });
        }

        const atencion = await em.findOneOrFail(Atencion, { idAtencion }, { populate: ['cliente'] });
        const acceso = puedeAccederAtencion(req.user, atencion.cliente?.idPersona);
        if (!acceso.ok) {
            return res.status(acceso.status).json({ message: acceso.message });
        }
        const serviciosAten = await em.find(
        AtSer,
        { atencion: atencion},
        { populate: [ 'productosUtilizados', 'atencion', 'servicio']}
        )
        const result = serviciosAten.map((as) => ({
        idAtSer: as.idAtSer,
        nombreServicio: as.servicio?.nombreServicio,
        modificado: as.modificado
        }));
        
        res.status(200).json({ message: 'found all servicios - atenciones ', data: result })
    } catch (error: any) {
        return handleControllerError(res, error);
    }
}


