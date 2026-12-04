

const API = '/socios';

const campos = {
    nombre:   document.getElementById('nombre'),
    correo:   document.getElementById('correo'),
    telefono: document.getElementById('telefono'),
    plan:     document.getElementById('plan'),
    fecha:    document.getElementById('fecha')
};
const inputId = document.getElementById('id');
const btnGuardar = document.getElementById('btnGuardar');
const btnActualizar = document.getElementById('btnActualizar');
const tabla = document.getElementById('tablaSocios');

function hoy() {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mes}-${dia}`;
}

// READ - CONSULTAR todos los socios
async function consultarSocios() {
    try {
        const respuesta = await fetch(API);

        if (!respuesta.ok) {
            throw new Error('No fue posible consultar los socios');
        }

        const socios = await respuesta.json();
        dibujarTabla(socios);
        document.getElementById('resumen').textContent =
            `Mostrando ${socios.length} socio${socios.length === 1 ? '' : 's'} registrado${socios.length === 1 ? '' : 's'}.`;

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
}

// READ - BUSCAR un socio por ID
async function buscarPorId() {
    const id = document.getElementById('buscarId').value.trim();

    if (!/^\d+$/.test(id) || Number(id) < 1) {
        mostrarMensaje('Escribe un ID válido (número entero mayor que 0)', true);
        return;
    }

    try {
        const respuesta = await fetch(`${API}/${id}`);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.error || 'No se encontró el socio');
        }

        dibujarTabla([datos]);
        document.getElementById('resumen').textContent = `Resultado de la búsqueda del ID ${id}.`;
        mostrarMensaje(`Socio con ID ${id} encontrado`);

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
}

function dibujarTabla(socios) {
    tabla.replaceChildren();

    if (socios.length === 0) {
        const fila = tabla.insertRow();
        const celda = fila.insertCell();
        celda.colSpan = 7;
        celda.className = 'vacio';
        celda.textContent = 'Todavía no hay socios registrados.';
        return;
    }

    socios.forEach(socio => {
        const fila = tabla.insertRow();
        fila.insertCell().textContent = socio.id;
        fila.insertCell().textContent = socio.nombre;
        fila.insertCell().textContent = socio.correo;
        fila.insertCell().textContent = socio.telefono;
        fila.insertCell().textContent = socio.plan;
        fila.insertCell().textContent = formatearFecha(socio.fecha_inscripcion);

        const celdaAcciones = fila.insertCell();
        celdaAcciones.className = 'acciones';

        const btnEditar = document.createElement('button');
        btnEditar.type = 'button';
        btnEditar.className = 'btn-tabla btn-editar';
        btnEditar.textContent = 'Editar';
        btnEditar.addEventListener('click', () => seleccionarSocio(socio.id));

        const btnEliminar = document.createElement('button');
        btnEliminar.type = 'button';
        btnEliminar.className = 'btn-tabla btn-eliminar';
        btnEliminar.textContent = 'Eliminar';
        btnEliminar.addEventListener('click', () => eliminarSocio(socio.id));

        celdaAcciones.append(btnEditar, btnEliminar);
    });
}

function formatearFecha(texto) {
    const [anio, mes, dia] = String(texto).slice(0, 10).split('-');
    return `${dia}/${mes}/${anio}`;
}

// CREATE - REGISTRAR socio
async function guardarSocio() {
    const socio = obtenerDatosFormulario();

    if (!socio) return;

    try {
        const respuesta = await fetch(API, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(socio)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw resultado;
        }

        limpiarFormulario();
        mostrarMensaje(`${resultado.mensaje} (ID ${resultado.id})`);
        consultarSocios();

    } catch (error) {
        mostrarErrorServidor(error);
    }
}

// ======================================
// SELECCIONAR socio para editar (usa GET /socios/:id)
// ======================================
async function seleccionarSocio(id) {
    try {
        const respuesta = await fetch(`${API}/${id}`);

        if (!respuesta.ok) {
            throw new Error('No se encontró el socio');
        }

        const socio = await respuesta.json();

        limpiarErrores();
        inputId.value = socio.id;
        campos.nombre.value = socio.nombre;
        campos.correo.value = socio.correo;
        campos.telefono.value = socio.telefono;
        campos.plan.value = socio.plan;
        campos.fecha.value = String(socio.fecha_inscripcion).slice(0, 10);

        btnActualizar.disabled = false;
        btnGuardar.disabled = true;

        mostrarMensaje(`Socio ${socio.id} seleccionado para actualizar`);
        campos.nombre.focus();
        window.scrollTo({ top: 0, behavior: 'smooth' });

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
}

// ======================================
// UPDATE - ACTUALIZAR socio
// ======================================
async function actualizarSocio() {
    const id = inputId.value;
    const socio = obtenerDatosFormulario();

    if (!id || !socio) return;

    try {
        const respuesta = await fetch(`${API}/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(socio)
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw resultado;
        }

        limpiarFormulario();
        mostrarMensaje(resultado.mensaje);
        consultarSocios();

    } catch (error) {
        mostrarErrorServidor(error);
    }
}

// DELETE - ELIMINAR socio
async function eliminarSocio(id) {
    const confirmar = confirm('¿Estás seguro de eliminar a este socio?');

    if (!confirmar) return;

    try {
        const respuesta = await fetch(`${API}/${id}`, {
            method: 'DELETE'
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw resultado;
        }

        mostrarMensaje(resultado.mensaje);
        consultarSocios();

    } catch (error) {
        mostrarErrorServidor(error);
    }
}

// VALIDACIÓN en el navegador (antes de enviar al servidor)
function obtenerDatosFormulario() {
    limpiarErrores();
    let valido = true;

    const nombre = campos.nombre.value.trim();
    const correo = campos.correo.value.trim();
    const telefono = campos.telefono.value.trim();
    const plan = campos.plan.value;
    const fecha = campos.fecha.value;

    if (nombre.length < 3 || nombre.length > 60) {
        marcarError('nombre', 'El nombre es obligatorio (entre 3 y 60 caracteres).');
        valido = false;
    } else if (!/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ .'-]*$/.test(nombre)) {
        marcarError('nombre', 'El nombre solo puede contener letras y espacios.');
        valido = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
        marcarError('correo', 'Escribe un correo electrónico válido (ej. socio@ejemplo.com).');
        valido = false;
    }

    if (!/^\d{10}$/.test(telefono)) {
        marcarError('telefono', 'El teléfono debe tener exactamente 10 dígitos.');
        valido = false;
    }

    if (plan === '') {
        marcarError('plan', 'Selecciona un plan.');
        valido = false;
    }

    if (fecha === '') {
        marcarError('fecha', 'La fecha de inscripción es obligatoria.');
        valido = false;
    } else if (fecha > hoy()) {
        marcarError('fecha', 'La fecha no puede ser futura.');
        valido = false;
    }

    if (!valido) {
        mostrarMensaje('Verifica los datos del formulario', true);
        return null;
    }

    return { nombre, correo, telefono, plan, fecha_inscripcion: fecha };
}

function marcarError(campo, texto) {
    campos[campo].classList.add('invalido');
    document.getElementById(`err-${campo}`).textContent = texto;
}

function limpiarErrores() {
    Object.keys(campos).forEach(campo => {
        campos[campo].classList.remove('invalido');
        document.getElementById(`err-${campo}`).textContent = '';
    });
}

// LIMPIAR formulario
function limpiarFormulario() {
    inputId.value = '';
    campos.nombre.value = '';
    campos.correo.value = '';
    campos.telefono.value = '';
    campos.plan.value = '';
    campos.fecha.value = hoy();

    limpiarErrores();
    btnActualizar.disabled = true;
    btnGuardar.disabled = false;

    mostrarMensaje('');
}

// MENSAJES
function mostrarMensaje(texto, error = false) {
    const elemento = document.getElementById('mensaje');
    elemento.replaceChildren();
    elemento.textContent = texto;
    elemento.className = texto ? (error ? 'fallo' : 'ok') : '';
}

function mostrarErrorServidor(error) {
    const elemento = document.getElementById('mensaje');
    elemento.replaceChildren();
    elemento.className = 'fallo';
    elemento.textContent = (error && error.error) || (error && error.message) || 'Ocurrió un error inesperado';

    if (error && Array.isArray(error.detalles)) {
        const lista = document.createElement('ul');
        error.detalles.forEach(d => {
            const li = document.createElement('li');
            li.textContent = d;
            lista.appendChild(li);
        });
        elemento.appendChild(lista);
    }
}

// EVENTOS
btnGuardar.addEventListener('click', guardarSocio);
btnActualizar.addEventListener('click', actualizarSocio);
document.getElementById('btnLimpiar').addEventListener('click', limpiarFormulario);
document.getElementById('btnConsultar').addEventListener('click', consultarSocios);
document.getElementById('btnBuscar').addEventListener('click', buscarPorId);
document.getElementById('buscarId').addEventListener('keydown', e => {
    if (e.key === 'Enter') buscarPorId();
});

campos.telefono.addEventListener('input', () => {
    campos.telefono.value = campos.telefono.value.replace(/\D/g, '');
});

campos.fecha.max = hoy();
campos.fecha.value = hoy();
document.addEventListener('DOMContentLoaded', consultarSocios);
