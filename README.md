# Mercado Aula — Simulador de Tienda y Dinero Chileno (CLP)

Aplicación educativa interactiva en pesos chilenos (CLP), diseñada con principios de **Diseño Universal para el Aprendizaje (DUA)** para apoyar a personas adultas con discapacidad cognitiva en el manejo práctico del dinero, compras cotidianas y gestión básica de inventario.

## Funcionalidades principales

### 1. Menú principal y Pestaña 1 · Tienda
- **Rol Vendedor:** Registro y edición de alimentos (con opción de **adjuntar imagen** desde el equipo o celular), precios en CLP, descuentos, IVA, fecha de vencimiento y control visual de existencias y alertas de reposición.
- **Rol Cliente (4 pasos guiados con lectura en voz alta en español):**
  1. **Lista de compras:** Selección visual de alimentos o lista personalizada.
  2. **Pasillos y productos:** Navegación por categorías (Frutas y Verduras, Bebidas, Dulces y Chocolates, Lácteos, Panadería, Granos y Despensa) con síntesis de voz en pesos chilenos.
  3. **Entregar dinero:** Pago interactivo haciendo clic sobre monedas ($10, $50, $100, $500) y billetes ($1.000, $2.000, $5.000, $10.000, $20.000), más opción de **desarrollar el algoritmo pictórico** columna por columna para sumar la compra o calcular el vuelto.
  4. **Pedir vuelto:** Verificación guiada del vuelto cuando el pago no es exacto (también con **algoritmo pictórico** opcional) y emisión de boleta.
- **Boletas:** Historial de compras realizadas con detalle y descarga en formato CSV.

### 2. Pestaña 2 · Ejercicios con dinero
Graduado en 3 niveles (**Fácil**, **Medio** y **Avanzado**):
1. **Sistema decimal con dinero:** Equivalencias en grupos de 10 y de 2 ($10 → $100 → $1.000 → $10.000) y tabla de valor posicional.
2. **Reunir monto:** Armar el valor pedido tocando monedas y billetes.
3. **Contar dinero:** Calcular el total exacto a partir del dinero presentado en pantalla.
4. **Algoritmo pictórico:** Sumas y restas verticales columna por columna (`$10`, `$100`, `$1.000`, `$10.000`) con billetes y monedas y botones interactivos de canje/reserva y préstamo.
5. **Sumas y restas:** Operaciones visuales con monedas y billetes.

---

## Cómo ejecutar el proyecto en tu computador

Requisitos: [Node.js](https://nodejs.org/) (versión 20 o superior).

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo
npm run dev

# 3. Compilar para producción (genera la carpeta dist/)
npm run build
```

---

## Cómo descargarlo y publicarlo en GitHub y GitHub Pages

Este repositorio ya incluye:
- Todas las imágenes locales de billetes, monedas y alimentos (`public/assets/aistudio/` y `src/assets/images/`).
- El flujo automático `.github/workflows/deploy.yml` para publicar gratis con **GitHub Pages** usando rutas relativas (`GITHUB_PAGES=true`).

### Paso 1: Descargar o exportar desde Google AI Studio
- Haz clic en el botón **Download app** (descargar ZIP) o **Save to GitHub** en la barra superior de Google AI Studio para obtener todos los archivos del proyecto en tu computador o directamente en tu cuenta de GitHub.

### Paso 2: Subir el código a GitHub (si descargaste el ZIP)
Descomprime la carpeta y ejecuta en la terminal dentro de esa carpeta:

```bash
git init
git add .
git commit -m "Publicar Mercado Aula"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main
```

### Paso 3: Activar GitHub Pages en tu repositorio
1. Abre tu repositorio en GitHub y entra a **Settings** (Configuración).
2. En el menú lateral izquierdo, haz clic en **Pages**.
3. En **Build and deployment > Source**, selecciona **GitHub Actions**.
4. Cada vez que subas cambios a la rama `main` (o ejecutes el flujo manualmente desde la pestaña **Actions**), GitHub compilará y publicará tu aplicación en `https://TU_USUARIO.github.io/TU_REPOSITORIO/`.
