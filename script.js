let fechaActual;

const inputFecha = document.getElementById("input-fecha");

// Usa formato local compatible con input type="date"
const fechaLocal = new Date().toLocaleDateString("en-CA");

inputFecha.value = fechaLocal;
fechaActual = fechaLocal;

function calcularAsistencias(estudiante) {
  return Object.values(estudiante.registros)
    .filter(valor => valor === true)
    .length;
}

async function llamarAPI(datos) {
  const clave = sessionStorage.getItem("clave") || prompt("Clave de acceso:");
  // Sin encabezados: así Apps Script no da error de CORS
  const respuesta = await fetch(API_URL, {
    method: "POST",
    body: JSON.stringify({ ...datos, clave })
  });
  const data = await respuesta.json();
  if (!data.ok) {
    if (data.error === "CLAVE") sessionStorage.removeItem("clave");
    throw new Error(data.error === "CLAVE" ? "Clave incorrecta" : data.error);
  }
  sessionStorage.setItem("clave", clave);
  return data;
}

// Aviso flotante: "Cargando…", "Guardando…", "Guardado ✓"
const aviso = document.createElement("div");
aviso.setAttribute("role", "status");
aviso.style.cssText = "position:fixed;left:50%;bottom:20px;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(0,0,0,0.8);color:white;font-family:Poppins,sans-serif;font-size:14px;z-index:2000;pointer-events:none;display:none";
document.body.appendChild(aviso);

let temporizadorAviso;
function mostrarAviso(texto, duracion) {
  clearTimeout(temporizadorAviso);
  aviso.textContent = texto;
  aviso.style.display = texto ? "block" : "none";
  if (duracion) temporizadorAviso = setTimeout(() => mostrarAviso(""), duracion);
}

// Guarda de a un cambio, en orden
let cola = Promise.resolve();
let pendientes = 0;
let huboError = false;

function guardar(estudiante, cambio) {
  const grupo = grupos[grupoActualIndex].nombre;
  const semestre = semestreActual;
  if (pendientes === 0) huboError = false;
  pendientes++;
  mostrarAviso("Guardando…");

  cola = cola
    .then(() => llamarAPI({ ...cambio, semestre, grupo, id: estudiante.id }))
    .catch(error => {
      huboError = true;
      alert("No se guardó el cambio: " + error.message + ". Recargá la página.");
    })
    .then(() => {
      pendientes--;
      if (pendientes > 0) return;
      if (huboError) mostrarAviso("Hay cambios sin guardar", 5000);
      else mostrarAviso("Guardado ✓", 2000);
    });
}

// Avisa si se intenta cerrar la página mientras se guarda
window.addEventListener("beforeunload", e => {
  if (pendientes > 0) {
    e.preventDefault();
    e.returnValue = "";
  }
});

let grupos = [];
let semestres = {};

// Fotos ya descargadas (se borran al cerrar la pestaña)
const FOTO_VACIA = "data:image/gif;base64,R0lGODlhAQABAIAAAMzMzP///yH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==";
let fotos = {};
try { fotos = JSON.parse(sessionStorage.getItem("fotos")) || {}; } catch (e) {}
const pedidas = new Set();

function nombreFoto(ruta) {
  return String(ruta).split("/").pop();
}

async function cargarFotos() {
  const faltan = [...new Set(estudiantes.map(e => nombreFoto(e.foto)))]
    .filter(n => n && !fotos[n] && !pedidas.has(n));
  if (!faltan.length) return;
  faltan.forEach(n => pedidas.add(n));

  try {
    const data = await llamarAPI({ accion: "fotos", nombres: faltan });
    Object.assign(fotos, data.fotos);
    document.querySelectorAll("img[data-nombre]").forEach(img => {
      if (fotos[img.dataset.nombre]) img.src = fotos[img.dataset.nombre];
    });
    try { sessionStorage.setItem("fotos", JSON.stringify(fotos)); } catch (e) {}
  } catch (error) {
    faltan.forEach(n => pedidas.delete(n));
    console.error("Error cargando fotos:", error);
  }
}
let semestreActual;
let horarios = [];
let desarrollos = [];
let grupoActualIndex = 0;
let estudiantes = [];

async function cargarEstudiantes() {
  try {
    mostrarAviso("Cargando…");
    const data = await llamarAPI({ accion: "leer" });

    semestres = data.semestres;
    horarios = data.horarios;
    desarrollos = data.desarrollos || [];

    const disponibles = Object.keys(semestres).sort();
    if (!disponibles.length) throw new Error("No hay estudiantes con semestre en la planilla");

    let guardado;
    try { guardado = sessionStorage.getItem("semestre"); } catch (e) {}
    // Por defecto, el semestre más reciente
    seleccionarSemestre(semestres[guardado] ? guardado : disponibles[disponibles.length - 1]);
    mostrarAviso("");
  } catch (error) {
    mostrarAviso("");
    console.error("Error cargando estudiantes:", error);
    alert("No se pudieron cargar los datos: " + error.message);
  }
}

const enlaces = document.querySelectorAll(".pestanas a");

enlaces.forEach(enlace => {
  const archivoActual = window.location.pathname.split("/").pop();

  if (enlace.getAttribute("href") === archivoActual) {
    enlace.classList.add("activo");
  }
});

const contenedor = document.getElementById("contenedorTabla");

const tabla = document.createElement("table");

tabla.classList.add("tabla-estudiantes");

contenedor.appendChild(tabla);

const thead = document.createElement("thead");
tabla.appendChild(thead);

const tbody = document.createElement("tbody");
tabla.appendChild(tbody);

const filaEncabezados = document.createElement("tr");
thead.appendChild(filaEncabezados);

const encabezados = ["Foto", "Nombre", "Pasaje de lista", "Asistencias", "Juicio de la primera reunión", "Juicio de la segunda reunión"];

encabezados.forEach((encabezado, index) => {
  const celda = document.createElement("th");
  celda.textContent = encabezado;

  if (index === 2) {
    celda.classList.add("col-lista");
  }

  if (index >= 4) {
    celda.classList.add("col-reunion");
  }

  filaEncabezados.appendChild(celda);
});

function agregarCelda(fila, texto, indiceColumna) {
  const celda = document.createElement("td");
  celda.textContent = texto;

  // Columna 3 → Pasaje de lista
  if (indiceColumna === 2) {
    celda.classList.add("col-lista");
  }

  // Columna 4 en adelante → Reuniones
  if (indiceColumna >= 4) {
    celda.classList.add("col-reunion");
  }

  fila.appendChild(celda);
}

function agregarImagen(fila, ruta) {
  const celda = document.createElement("td");

  const imagen = document.createElement("img");
  imagen.dataset.nombre = nombreFoto(ruta);
  imagen.src = fotos[imagen.dataset.nombre] || FOTO_VACIA;

  imagen.classList.add("foto-estudiante"); // 👈 importante

  celda.appendChild(imagen);
  fila.appendChild(celda);


}

function mostrarTabla() {

  tbody.innerHTML = ""; // limpiar por si se vuelve a renderizar

  estudiantes.forEach((estudiante, index) => {

    const fila = document.createElement("tr");

    const numero = String(index + 1).padStart(2, "0");

    agregarImagen(fila, estudiante.foto);
    agregarCelda(fila, `${numero} - ${estudiante.apellidos}, ${estudiante.nombres}`, 1);

    const celdaLista = document.createElement("td");
    celdaLista.classList.add("col-lista");

    const estado = document.createElement("span");
    estado.classList.add("estado-asistencia");

    celdaLista.appendChild(estado);
    fila.appendChild(celdaLista);

    agregarCelda(fila, calcularAsistencias(estudiante), 3);

    const celdaJuicioPrimera = document.createElement("td");

    celdaJuicioPrimera.textContent = estudiante.juicioPrimera;
    celdaJuicioPrimera.contentEditable = true;
    celdaJuicioPrimera.classList.add("editable");

    celdaJuicioPrimera.addEventListener("blur", () => {
      if (estudiante.juicioPrimera === celdaJuicioPrimera.textContent) return;
      estudiante.juicioPrimera = celdaJuicioPrimera.textContent;
      guardar(estudiante, { accion: "juicio", campo: "juicioPrimera", valor: estudiante.juicioPrimera });
    });

    fila.appendChild(celdaJuicioPrimera);


    const celdaJuicioSegunda = document.createElement("td");

    celdaJuicioSegunda.textContent = estudiante.juicioSegunda;
    celdaJuicioSegunda.contentEditable = true;
    celdaJuicioSegunda.classList.add("editable");

    celdaJuicioSegunda.addEventListener("blur", () => {
      if (estudiante.juicioSegunda === celdaJuicioSegunda.textContent) return;
      estudiante.juicioSegunda = celdaJuicioSegunda.textContent;
      guardar(estudiante, { accion: "juicio", campo: "juicioSegunda", valor: estudiante.juicioSegunda });
    });

    fila.appendChild(celdaJuicioSegunda);

    tbody.appendChild(fila);

    // Si ya existe registro en esa fecha, marcarlo
    let asistio = estudiante.registros[fechaActual] === true;

    estado.textContent = asistio ? "✔" : "✖";
    estado.title = asistio ? "Asistió" : "No asistió";
    estado.classList.add(asistio ? "asistio" : "no-asistio");

    estado.addEventListener("click", () => {

      asistio = !asistio;

      estudiante.registros[fechaActual] = asistio;
      fila.children[3].textContent = calcularAsistencias(estudiante);

      estado.textContent = asistio ? "✔" : "✖";
      estado.title = asistio ? "Asistió" : "No asistió";

      estado.classList.toggle("asistio");
      estado.classList.toggle("no-asistio");

      estado.classList.add("pop");

      setTimeout(() => {
        estado.classList.remove("pop");
      }, 250);

      guardar(estudiante, { accion: "asistencia", fecha: fechaActual, valor: asistio });
    });
  });
}

function formatearFecha(fechaString) {
  // Separar manualmente año, mes y día
  const [anio, mes, dia] = fechaString.split("-");

  // Crear fecha en horario local
  const fecha = new Date(anio, mes - 1, dia);

  const opciones = {
    weekday: "long",
    day: "numeric",
    month: "long"
  };

  let partes = fecha
    .toLocaleDateString("es-ES", opciones)
    .replace(",", "")
    .split(" ");

  // Capitalizar día
  partes[0] = partes[0].charAt(0).toUpperCase() + partes[0].slice(1);

  // Capitalizar mes
  const ultimoIndice = partes.length - 1;
  partes[ultimoIndice] =
    partes[ultimoIndice].charAt(0).toUpperCase() +
    partes[ultimoIndice].slice(1);

  return partes.join(" ");
}

cargarEstudiantes();
actualizarEncabezadoFecha();

const boton = document.getElementById("btn-lista");

if (boton) {
  boton.addEventListener("click", () => {
    tabla.classList.toggle("modo-lista");
    panelLista.classList.toggle("visible");

    boton.textContent = tabla.classList.contains("modo-lista")
      ? "Ver reuniones"
      : "Pasaje de Lista";
  });
}

function actualizarEncabezadoFecha() {
  filaEncabezados.children[2].textContent =
    `Pasaje de lista (${formatearFecha(fechaActual)})`;
}

inputFecha.addEventListener("change", () => {
  fechaActual = inputFecha.value;
  actualizarEncabezadoFecha();
  mostrarTabla();
});

const panelLista = document.getElementById("panel-lista");

function crearMenuGrupos() {
  const menu = document.getElementById("menu-grupos");
  menu.innerHTML = "";

  grupos.forEach((grupo, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = grupo.nombre;
    btn.setAttribute("aria-pressed", index === grupoActualIndex);
    btn.addEventListener("click", () => seleccionarGrupo(index));
    menu.appendChild(btn);
  });
}

const menuSemestres = document.createElement("nav");
menuSemestres.className = "selector-grupos";
menuSemestres.setAttribute("aria-label", "Semestres");
menuSemestres.style.paddingBottom = "0";
document.getElementById("menu-grupos")?.before(menuSemestres);

function seleccionarSemestre(semestre) {
  semestreActual = semestre;
  // Orden por nombre: 1º 1, 1º 3, 3º 3, 3º 4
  grupos = semestres[semestre].sort((a, b) =>
    a.nombre.localeCompare(b.nombre, "es", { numeric: true })
  );
  try { sessionStorage.setItem("semestre", semestre); } catch (e) {}

  menuSemestres.replaceChildren(...Object.keys(semestres).sort().map(nombre => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = nombre.replace(/^(\d+)-S(\d)$/, "$1 · Semestre $2");
    btn.setAttribute("aria-pressed", nombre === semestre);
    btn.addEventListener("click", () => seleccionarSemestre(nombre));
    return btn;
  }));

  let grupo;
  try { grupo = localStorage.getItem("grupo"); } catch (e) {}
  seleccionarGrupo(Math.max(0, grupos.findIndex(g => g.nombre === grupo)));
}

function seleccionarGrupo(index) {
  grupoActualIndex = index;
  estudiantes = grupos[index].estudiantes;
  estudiantes.sort((a, b) => a.apellidos.localeCompare(b.apellidos));

  const nombre = grupos[index].nombre;
  try { localStorage.setItem("grupo", nombre); } catch (e) {}

  document.getElementById("grupo-actual").textContent = nombre;
  prepararHorarios(nombre);
  document.title = `${nombre} - Portafolio AAPP`;

  crearMenuGrupos();
  mostrarTabla();
  document.dispatchEvent(new Event("cambio-grupo"));
  cargarFotos();
  document.querySelector('#menu-grupos [aria-pressed="true"]')
    .scrollIntoView({ block: "nearest", inline: "nearest" });
}

// Ventana con los horarios del grupo
const ventanaHorarios = document.createElement("dialog");
ventanaHorarios.className = "ventana-horarios";
document.body.appendChild(ventanaHorarios);
// Se cierra al tocar fuera de la ventana
ventanaHorarios.addEventListener("click", e => {
  if (e.target === ventanaHorarios) ventanaHorarios.close();
});

function crear(etiqueta, texto, clase) {
  const elemento = document.createElement(etiqueta);
  if (texto) elemento.textContent = texto;
  if (clase) elemento.className = clase;
  return elemento;
}

function prepararHorarios(grupo) {
  const boton = crear("button", "🕒 Horarios", "btn-horarios");
  boton.type = "button";
  boton.addEventListener("click", () => {
    const contenido = crear("section");
    contenido.appendChild(crear("h2", "Horarios · " + grupo));

    const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const bloques = horarios
      .filter(h => h.semestre === semestreActual && h.grupo === grupo)
      .sort((a, b) => dias.indexOf(a.dia) - dias.indexOf(b.dia) || a.hora.localeCompare(b.hora));
    if (!bloques.length) contenido.appendChild(crear("p", "Horarios a definir"));

    let dia, lista;
    bloques.forEach(bloque => {
      if (bloque.dia !== dia) {
        dia = bloque.dia;
        contenido.appendChild(crear("h3", dia));
        lista = contenido.appendChild(crear("ul"));
      }
      const item = lista.appendChild(crear("li"));
      item.appendChild(crear("strong", bloque.hora));
      if (bloque.asignatura) {
        const docente = bloque.docente || "a completar";
        item.appendChild(crear("span", `Dupla: ${bloque.asignatura} · Docente: ${docente}`));
      }
    });

    const cerrar = crear("button", "Cerrar", "cerrar");
    cerrar.type = "button";
    cerrar.addEventListener("click", () => ventanaHorarios.close());
    contenido.appendChild(cerrar);

    ventanaHorarios.replaceChildren(contenido);
    ventanaHorarios.showModal();
  });
  document.getElementById("horarios").replaceChildren(boton);
}