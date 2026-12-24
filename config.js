// Pegá acá la URL de tu aplicación web de Apps Script (termina en /exec)
const API_URL = "https://script.google.com/macros/s/AKfycbxNDPTSlKHYM8A3XK1dCzP6UrxocIzzXWbgl-BT0gYgakkmmyff2wmbVjP4TZiNncQq/exec";

// El nombre de cada grupo tiene que ser igual al de la planilla
const HORARIOS = {
  "1º 1 - Matutino": "MAR (09:35 a 10:15) (Dupla: Id. Español) - MAR (10:15 a 10:55) (Dupla: Id. Español) - MIE (11:00 a 11:40) - JUE (10:15 a 10:55) (Dupla: Inglés)",
  "1º 3 - Vespertino": "MAR (14:25 a 15:10) (Dupla: Biología) - MAR (15:25 a 16:05) (Dupla: Id. Español) - MIE (14:25 a 15:10) - JUE (16:50 a 17:30) (Dupla: Id. Español)",
  "3º 3 - Vespertino": "MIE (13:00 a 13:40) - MIE (13:40 a 14:20) - JUE (13:40 a 14:20) - JUE (14:20 a 15:10) (Dupla: Inglés)",
  "3º 3 - Vespertino": "LUN (15:25 a 16:05) - LUN (16:05 a 16:50) - JUE (15:25 a 16:05) (Dupla: Ed. Social) - JUE (16:05 a 16:50)"
};
