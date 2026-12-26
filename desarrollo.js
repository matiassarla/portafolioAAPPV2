// Registro de clases del semestre y grupo seleccionados
const form = document.getElementById("form-desarrollo");
const cajaForm = document.getElementById("caja-form");
const tituloForm = document.getElementById("titulo-form");
const filtroTexto = document.getElementById("filtro-texto");
const filtroMes = document.getElementById("filtro-mes");
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

let editando = null;      // id del desarrollo que se está editando
let contexto = null;      // semestre y grupo en pantalla
const borradores = {};    // lo escrito sin guardar en cada grupo

MESES.forEach((mes, i) => filtroMes.add(new Option(mes, String(i + 1).padStart(2, "0"))));

const datosForm = () => Object.fromEntries(new FormData(form));

function cargarForm(datos) {
  form.reset();
  form.elements.fecha.value = fechaLocal;
  Object.entries(datos || {}).forEach(([nombre, valor]) => {
    if (form.elements[nombre]) form.elements[nombre].value = valor;
  });
  tituloForm.textContent = editando ? "✎ Editar desarrollo" : "+ Ingresar nuevo desarrollo";
}

function limpiarForm() {
  editando = null;
  cargarForm();
  cajaForm.open = false;
}

document.addEventListener("cambio-grupo", () => {
  if (contexto) borradores[contexto.clave] = { editando, datos: datosForm(), abierto: cajaForm.open };

  const grupo = grupos[grupoActualIndex].nombre;
  contexto = { semestre: semestreActual, grupo, clave: semestreActual + "|" + grupo };

  const borrador = borradores[contexto.clave];
  editando = borrador ? borrador.editando : null;
  cargarForm(borrador?.datos);
  cajaForm.open = borrador?.abierto || false;
  filtroTexto.value = "";
  filtroMes.value = "";
  mostrarDesarrollos();
});

const delGrupo = () => desarrollos.filter(d => d.semestre === contexto.semestre && d.grupo === contexto.grupo);

function mostrarDesarrollos() {
  const todos = delGrupo();
  const sumar = valor => todos.filter(d => d.dictado === valor).reduce((total, d) => total + Number(d.horas), 0);
  document.getElementById("resumen-horas").textContent =
    `Horas dictadas: ${sumar("Sí")} · No dictadas: ${sumar("No")}`;

  const busqueda = filtroTexto.value.toLowerCase();
  const visibles = todos
    .filter(d => d.texto.toLowerCase().includes(busqueda))
    .filter(d => !filtroMes.value || d.fecha.split("-")[1] === filtroMes.value)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  const lista = document.getElementById("lista-desarrollo");
  lista.replaceChildren(...visibles.map(crearFila));
  if (!visibles.length) {
    const celda = crear("td", "No hay desarrollos para mostrar");
    celda.colSpan = 7;
    lista.appendChild(crear("tr")).appendChild(celda);
  }
}

function crearFila(d) {
  const fila = crear("tr");
  const celda = (etiqueta, texto, clase) => {
    const td = fila.appendChild(crear("td", texto, clase));
    td.dataset.titulo = etiqueta;
    return td;
  };
  const [anio, mes, dia] = d.fecha.split("-");
  celda("Fecha", `${dia}/${mes}/${anio}`);
  const texto = celda("Desarrollo", d.texto, "texto");
  if (d.enlace.startsWith("https://")) {
    const enlace = texto.appendChild(crear("a", "📎 Ver material"));
    enlace.href = d.enlace;
    enlace.target = "_blank";
    enlace.rel = "noopener";
  }
  celda("Evaluación", d.evaluacion);
  celda("Dictado", d.dictado);
  celda("Horas", String(d.horas));
  celda("Tipo", d.tipo);

  const acciones = celda("Acciones");
  const editar = acciones.appendChild(crear("button", "Editar"));
  editar.addEventListener("click", () => {
    editando = d.id;
    cargarForm(d);
    cajaForm.open = true;
    cajaForm.scrollIntoView({ behavior: "smooth" });
  });
  const borrar = acciones.appendChild(crear("button", "Borrar"));
  borrar.addEventListener("click", async () => {
    if (!confirm(`¿Borrar el desarrollo del ${dia}/${mes}?`)) return;
    borrar.disabled = true;
    const hecho = await enviar({ accion: "borrarDesarrollo", id: d.id });
    borrar.disabled = false;
    if (!hecho) return;
    desarrollos = desarrollos.filter(x => x.id !== d.id);
    if (editando === d.id) limpiarForm();
    mostrarDesarrollos();
  });
  return fila;
}

async function enviar(datos) {
  pendientes++;
  mostrarAviso("Guardando…");
  try {
    await llamarAPI(datos);
    mostrarAviso("Guardado ✓", 2000);
    return true;
  } catch (error) {
    mostrarAviso("");
    alert("No se guardó el cambio: " + error.message);
    return false;
  } finally {
    pendientes--;
  }
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!contexto) return alert("Esperá a que carguen los datos.");

  const donde = contexto;
  const desarrollo = {
    ...datosForm(),
    id: editando || Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    semestre: donde.semestre,
    grupo: donde.grupo
  };
  const boton = document.getElementById("btn-guardar-desarrollo");
  boton.disabled = true;
  // Se bloquea el formulario y el cambio de grupo mientras se guarda
  const menus = [form, menuSemestres, document.getElementById("menu-grupos")];
  menus.forEach(m => m.inert = true);
  const hecho = await enviar({ accion: "guardarDesarrollo", desarrollo });
  menus.forEach(m => m.inert = false);
  boton.disabled = false;
  if (!hecho) return; // lo escrito queda en el formulario

  desarrollos = desarrollos.filter(x => x.id !== desarrollo.id).concat(desarrollo);
  limpiarForm();
  mostrarDesarrollos();
});

document.getElementById("btn-cancelar").addEventListener("click", limpiarForm);
filtroTexto.addEventListener("input", () => contexto && mostrarDesarrollos());
filtroMes.addEventListener("change", () => contexto && mostrarDesarrollos());

document.getElementById("btn-asistencia").addEventListener("click", () => {
  const fecha = form.elements.fecha.value;
  if (!estudiantes.some(e => fecha in e.registros)) return alert("No se pasó lista en esa fecha.");

  const nombres = asistio => {
    const lista = estudiantes
      .filter(e => (e.registros[fecha] === true) === asistio)
      .map(e => `${e.nombres} ${e.apellidos}`);
    if (!lista.length) return "ninguno";
    const ultimo = lista.pop();
    return lista.length ? `${lista.join(", ")} y ${ultimo}` : ultimo;
  };
  const texto = form.elements.texto;
  texto.value = `${texto.value.trim()}\nEstudiantes que asisten: ${nombres(true)}.\nEstudiantes que no asisten: ${nombres(false)}.`.trim();
});

cargarForm();
