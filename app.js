
const express = require('express');
const path = require('path');
const conexion = require('./conexion');

const app = express();
const PORT = process.env.PORT || 3000;

// ======================================
// MIDDLEWARE
// ======================================


app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

// ======================================
// VALIDACIONES (se repiten en el servidor aunque el front ya valide,
// porque cualquier cliente puede llamar a la API sin pasar por el formulario)
// ======================================
const PLANES = [
    'Membresía mensual',
    'Plan anual',
    'Clases grupales',
    'Entrenamiento personal',
    'Clase de prueba'
];

function fechaHoy() {
    // 'en-CA' entrega el formato AAAA-MM-DD
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
}

function validarSocio(body) {
    const errores = [];
    const { nombre, correo, telefono, plan, fecha_inscripcion } = body || {};

    // Nombre: texto de 3 a 60 caracteres, solo letras, espacios y . ' -
    if (typeof nombre !== 'string' || nombre.trim().length < 3 || nombre.trim().length > 60) {
        errores.push('El nombre es obligatorio (entre 3 y 60 caracteres).');
    } else if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ .'-]*$/.test(nombre.trim())) {
        errores.push('El nombre solo puede contener letras y espacios.');
    }

    // Correo: formato válido y máximo 100 caracteres
    if (typeof correo !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim()) || correo.trim().length > 100) {
        errores.push('Escribe un correo electrónico válido.');
    }

    // Teléfono: exactamente 10 dígitos
    if (!/^\d{10}$/.test(String(telefono ?? '').trim())) {
        errores.push('El teléfono debe tener exactamente 10 dígitos.');
    }

    // Plan: debe ser uno de los planes del catálogo
    if (!PLANES.includes(plan)) {
        errores.push('Selecciona un plan válido.');
    }

    // Fecha: AAAA-MM-DD, real y no futura
    const f = String(fecha_inscripcion ?? '');
    const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) &&
        new Date(f).toISOString().slice(0, 10) === f;
    if (!fechaValida) {
        errores.push('La fecha de inscripción no es válida.');
    } else if (f > fechaHoy()) {
        errores.push('La fecha de inscripción no puede ser futura.');
    }

    return errores;
}

function idValido(id) {
    return /^\d+$/.test(id) && Number(id) > 0;
}

function limpiarSocio(body) {
    return [
        body.nombre.trim(),
        body.correo.trim().toLowerCase(),
        String(body.telefono).trim(),
        body.plan,
        body.fecha_inscripcion
    ];
}

// ======================================
// RUTA PRINCIPAL
// ======================================
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ======================================
// 1. READ - CONSULTAR TODOS LOS SOCIOS
// GET /socios
// ======================================
app.get('/socios', async (req, res) => {
    try {
        const [socios] = await conexion.query(
            'SELECT id, nombre, correo, telefono, plan, fecha_inscripcion FROM socios ORDER BY id DESC'
        );
        res.json(socios);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar los socios' });
    }
});

// ======================================
// 2. READ - CONSULTAR UN SOCIO POR ID
// GET /socios/:id
// ======================================
app.get('/socios/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({ error: 'El ID debe ser un número entero positivo' });
        }

        const [socios] = await conexion.execute(
            'SELECT id, nombre, correo, telefono, plan, fecha_inscripcion FROM socios WHERE id = ?',
            [id]
        );

        if (socios.length === 0) {
            return res.status(404).json({ error: 'Socio no encontrado' });
        }

        res.json(socios[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al consultar el socio' });
    }
});

// ======================================
// 3. CREATE - REGISTRAR SOCIO
// POST /socios
// ======================================
app.post('/socios', async (req, res) => {
    try {
        const errores = validarSocio(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ error: 'Verifica los datos del socio', detalles: errores });
        }

        const sql = `
            INSERT INTO socios (nombre, correo, telefono, plan, fecha_inscripcion)
            VALUES (?, ?, ?, ?, ?)
        `;
        const [resultado] = await conexion.execute(sql, limpiarSocio(req.body));

        res.status(201).json({
            mensaje: 'Socio registrado correctamente',
            id: resultado.insertId
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ya existe un socio con ese correo electrónico' });
        }
        console.error(error);
        res.status(500).json({ error: 'Error al registrar el socio' });
    }
});

// ======================================
// 4. UPDATE - ACTUALIZAR SOCIO
// PUT /socios/:id
// ======================================
app.put('/socios/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({ error: 'El ID debe ser un número entero positivo' });
        }

        const errores = validarSocio(req.body);
        if (errores.length > 0) {
            return res.status(400).json({ error: 'Verifica los datos del socio', detalles: errores });
        }

        const sql = `
            UPDATE socios
            SET nombre = ?, correo = ?, telefono = ?, plan = ?, fecha_inscripcion = ?
            WHERE id = ?
        `;
        const [resultado] = await conexion.execute(sql, [...limpiarSocio(req.body), id]);

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Socio no encontrado' });
        }

        res.json({ mensaje: 'Socio actualizado correctamente' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ya existe otro socio con ese correo electrónico' });
        }
        console.error(error);
        res.status(500).json({ error: 'Error al actualizar el socio' });
    }
});

// ======================================
// 5. DELETE - ELIMINAR SOCIO
// DELETE /socios/:id
// ======================================
app.delete('/socios/:id', async (req, res) => {
    try {
        const { id } = req.params;

        if (!idValido(id)) {
            return res.status(400).json({ error: 'El ID debe ser un número entero positivo' });
        }

        const [resultado] = await conexion.execute(
            'DELETE FROM socios WHERE id = ?',
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ error: 'Socio no encontrado' });
        }

        res.json({ mensaje: 'Socio eliminado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error al eliminar el socio' });
    }
});

// ======================================
// MANEJO DE ERRORES GENERALES
// (por ejemplo, un JSON mal formado en el cuerpo de la petición)
// ======================================
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
});

// ======================================
// INICIAR SERVIDOR
// ======================================
app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
});
