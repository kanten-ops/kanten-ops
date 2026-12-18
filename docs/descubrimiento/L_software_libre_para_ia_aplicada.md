# L. Software libre para implementar IA aplicada en OpskrOn

**Versión 0.1, 24 de noviembre de 2026.** Nota de descubrimiento de solo lectura. No se incorporó nada al repositorio, no se descargó ningún modelo, dato ni repositorio completo y no se hizo commit. Cada dato lleva su marca según CLAUDE.md, sección 9: **[V]** leído hoy en la fuente, **[R]** fuente secundaria o dato deducido de otro sitio, **[NV]** sin verificar. **No es asesoramiento jurídico.** Un abogado debe revisar cada licencia antes de incorporar nada al producto.

## 1. Alcance, método y límites de lectura

El encargo del propietario es catalogar software libre que sirva para implementar los peldaños de la capa de IA descrita en `docs/NOTA_DISENO_CAPA_IA.md`: voz (V0 a V4), fotos (F0 a F4) y anomalías (A0 a A4), más la pasarela, la evaluación y el etiquetado. La política es la del catálogo de reutilización: solo licencias permisivas entran en el producto, y AGPL, GPL y BSL se estudian y se reimplementan. En esta nota «apto» significa que la licencia leída es compatible con esa política y el proyecto sirve a un peldaño. Una licencia permisiva no basta para adoptar: la decisión final depende también de mantenimiento, hardware y riesgo.

**Cómo se leyó.** La licencia del código se leyó con curl del archivo LICENSE, COPYING o license.txt en raw.githubusercontent.com. La licencia de los modelos se leyó en el encabezado de su ficha de Hugging Face, que es distinta de la del código. Las fechas de actividad vienen de los registros de paquetes, no de GitHub: PyPI, npm y el proxy de módulos de Go devuelven la fecha del último lanzamiento publicado y Hugging Face la de última modificación de la ficha. Esas fechas son **[V]** como dato del registro, pero no equivalen a la fecha del último commit. Los lenguajes no se leyeron proyecto a proyecto: salen de la ecosistema del paquete o del conocimiento general y cuentan como **[R]**.

**Qué no se pudo leer.** La API de GitHub y las páginas github.com respondieron 403 porque la sesión solo habilita repositorios atados, de modo que no hay fechas de commit ni de lanzamiento para los proyectos sin paquete (whisper.cpp, llama.cpp, WeNet, detectron2, CVAT y otros): quedan **[NV]**. La herramienta de búsqueda de Firecrawl devolvió un aviso de créditos agotados y no se usó. Se hizo en su lugar una búsqueda web general solo para sistemas parecidos a OpskrOn, y las licencias de lo que apareció se leyeron luego en cada LICENSE. No se buscó de nuevo software de rondas de vigilancia ni de fichaje con anomalías: el catálogo ya recoge que no existe un proyecto abierto maduro de rondas **[R]**. No se leyeron las páginas de documentación de ningún proyecto, así que cualquier capacidad que dependa de ellas, como los topes de coste de LiteLLM, sigue en **[NV]**. La calidad en español de la mayoría de modelos tampoco se leyó: solo se anotan cifras cuando la ficha las daba en texto.

## 2. Reconocimiento de voz utilizable en español

La nota de diseño sube la voz por peldaños y solo permite construir V1, el dictado con confirmación, tras decisión del propietario. Las piezas se dividen en motores, envoltorios que sirven un motor por red, y herramientas auxiliares como la detección de silencio, que además reduce el texto inventado en silencio que la nota teme. Hay una discrepancia que debe resolver un abogado: el README de Whisper dice que código y pesos son MIT **[V]**, mientras las fichas de Hugging Face de las tallas tiny, base, small, medium y large-v3 declaran Apache 2.0 y la de turbo declara MIT **[V]**. Las dos son permisivas, pero conviene citar la ficha de la talla exacta que se use.

La calidad en español solo se leyó en texto para Parakeet TDT 0.6B v3, cuya ficha da un error de palabras con decodificación voraz y sin modelo de lenguaje de 3,45 % en FLEURS, 4,39 % en Multilingual LibriSpeech y 3,41 % en CoVoST para el español **[V]**. Son corpus de habla leída y limpia, no de dictado en campo, y no son comparables con el dictado real. La ficha de Voxtral Mini cita el español entre sus idiomas principales y muestra el error de palabras solo en una imagen que no se leyó **[NV]**. Para Whisper, el README remite a una figura con el error por idioma que no se leyó **[NV]**, y la ficha de large-v3 advierte que el modelo puede producir texto no pronunciado y repeticiones y que rinde de forma desigual por idioma, acento y grupo demográfico **[V]**.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Hardware, riesgos y límites |
|---|---|---|---|---|---|
| openai/whisper, github.com/openai/whisper | Modelos de reconocimiento multilingüe, referencia de la familia. Python | openai-whisper 20250625, 2025-06-26 (PyPI) | Código MIT [V]. Pesos MIT según README [V] y Apache 2.0 o MIT según ficha de cada talla [V] | **Adaptar** como familia de modelos, mejor a través de faster-whisper. V1 | Tabla de tallas en la sección 2.1. Riesgo de texto inventado y repetición según su ficha [V]. Sin datos de español en texto [NV] |
| SYSTRAN/faster-whisper, github.com/SYSTRAN/faster-whisper | Reimplementación de Whisper sobre CTranslate2, hasta 4 veces más rápida con menos memoria según su README [V]. Python | 1.2.1, 2025-10-31 (PyPI) | MIT [V] | **Adoptar** para el servidor propio en la UE. V1 | Small en CPU con int8: 1 min 42 s para 13 minutos de audio y 1477 MB, en la CPU de su benchmark, no leída [V]. Large-v2 en GPU con int8: 2926 MB de VRAM [V]. GPU exige CUDA 12 y cuDNN 9 [V] |
| ggml-org/whisper.cpp, github.com/ggml-org/whisper.cpp | Whisper en C y C++ para CPU y dispositivos. C++ [R] | [NV], sin paquete | MIT [V] | **Vigilar.** Solo si el cliente lleva contenedor nativo. V1 en dispositivo | Hardware y tiempos no leídos [NV]. Una PWA pura no puede usarlo sin compilar a WebAssembly [NV] |
| k2-fsa/sherpa-onnx, github.com/k2-fsa/sherpa-onnx | Reconocimiento, detección de palabras clave y voz en dispositivo sobre ONNX. C++ con envoltorios [R] | 2.0.3, 2026-11-22 (PyPI) | Apache 2.0 [V]. Cada modelo que cargue lleva licencia propia [NV] | **Vigilar.** V1 en dispositivo y V2 con palabras clave | Hardware no leído [NV]. Que soporte el vocabulario cerrado de V2 no está confirmado [NV] |
| alphacep/vosk-api, github.com/alphacep/vosk-api | Reconocimiento sin conexión con modelos pequeños. C++ y envoltorios [R] | vosk 0.3.45, 2022-12-14 (PyPI); actividad del repositorio [NV] | Apache 2.0, archivo COPYING [V]. Modelos [NV] | **Vigilar.** Alternativa ligera. V1 | Último paquete de 2022, mantenimiento dudoso. Calidad en español [NV] |
| huggingface/transformers.js, github.com/huggingface/transformers.js | Ejecuta modelos de Transformers en el navegador con WebAssembly o WebGPU. JavaScript | @huggingface/transformers 4.3.2, 2026-10-27 (npm) | Apache 2.0 [V]. Cada modelo, licencia propia [NV] | **Adoptar tras prueba.** V1 en una PWA pura, con modelo pequeño de descarga opcional | Peso del modelo frente al objetivo de la PWA de menos de 5 MB: la descarga es aparte y su tamaño real se debe medir [NV]. Rendimiento en gama baja [NV] |
| m-bain/whisperX, github.com/m-bain/whisperX | Transcripción con alineación de palabras y separación de hablantes. Python | 3.8.6, 2026-05-25 (PyPI) | BSD-2 [V] | **Adaptar** solo la alineación de tiempos. **Se desactiva la separación de hablantes**, porque V4 cierra por política identificar por voz. V1 | La separación de hablantes depende de pyannote, cuyos modelos tienen condiciones de acceso no leídas [NV] |
| pyannote/pyannote-audio, github.com/pyannote/pyannote-audio | Separación e identificación de hablantes. Python | pyannote.audio 4.1.1, 2026-11-19 (PyPI) | Código MIT [V]. Modelos [NV] | **Descartar por política**, no por licencia: es identificación por voz, cerrada en V4 | Dato biométrico en cuanto se use para reconocer a alguien |
| snakers4/silero-vad, github.com/snakers4/silero-vad | Detección de actividad de voz, para recortar silencio y ruido antes de transcribir. Python y ONNX [R] | 6.3, 2026-11-23 (PyPI) | MIT [V] | **Adoptar.** Apoyo de V1 y V2: evita transcribir silencio, donde la ficha de Whisper reconoce el texto inventado [V] | Calidad con ruido de obra [NV] |
| NVIDIA/NeMo y modelos Parakeet TDT 0.6B v3 y Canary 1B v2, github.com/NVIDIA/NeMo, huggingface.co/nvidia/parakeet-tdt-0.6b-v3 | Marco de reconocimiento de NVIDIA y sus modelos europeos. Python | nemo_toolkit 3.0.0, 2026-08-07 (PyPI). Fichas actualizadas 2026-08-05 y 2026-08-31 (HF) | Código Apache 2.0 [V]. Pesos **CC BY 4.0** en ambas fichas [V] | **Adaptar** con atribución, si el abogado acepta CC BY para pesos. V1 en servidor | Parakeet: 627 millones de parámetros [V], mínimo 2 GB de RAM para cargarlo [V], 25 idiomas europeos con español, error de palabras en español de la sección 2 [V]. Canary: 979 millones de parámetros [V]. Marco pesado de instalar [R] |
| mistralai/Voxtral-Mini-3B-2507 y Voxtral-Small-24B-2507, huggingface.co/mistralai/Voxtral-Mini-3B-2507 | Modelos de audio y lenguaje que transcriben y responden sobre audio. Python | Fichas actualizadas 2025-07-28 y 2025-12-20 (HF) | Apache 2.0 [V] | **Adaptar** en servidor propio de la UE. V1 y, más tarde, V3 | Mini: 4,68 mil millones de parámetros y unos 9,5 GB de memoria de GPU en bf16 o fp16 [V]. Small: 24,3 mil millones [V], consumo [NV]. Cita el español entre sus idiomas principales [V] |
| moonshine-ai/moonshine, github.com/moonshine-ai/moonshine | Reconocimiento en continuo para dispositivos y navegador, con voz sintética. C++ y envoltorios [R] | moonshine-voice 0.1.6, 2026-11-06 (PyPI) | Código MIT [V]. Modelos MIT por defecto, incluidos los de continuo [V]. **El modelo español Base no continuo está bajo una licencia comunitaria no comercial** [V]. Voz sintética y datos con términos aparte [V] | **Adaptar con condición.** V1 y V2 en dispositivo | Cuál de los modelos en español es de continuo y MIT no se leyó [NV]. Hay que leer el LICENSE por modelo antes de usarlo |
| speaches-ai/speaches, github.com/speaches-ai/speaches | Servidor compatible con la API de OpenAI para transcripción, sobre faster-whisper. Python [R] | [NV] | MIT [V] | **Vigilar.** Envoltorio de V1 para el servidor propio, si no se escribe uno propio | Mantenimiento [NV] |
| collabora/WhisperLive, github.com/collabora/WhisperLive | Transcripción en directo por red con Whisper. Python [R] | [NV] | MIT [V] | **Vigilar.** Solo si V1 pide continuo. La nota exige pulsar y hablar, no micrófono abierto | Un servicio de flujo continuo choca con esa regla de la nota |
| speechbrain/speechbrain, github.com/speechbrain/speechbrain | Caja de herramientas de investigación para habla. Python | 1.1.2, 2026-10-14 (PyPI) | Apache 2.0 [V] | **Vigilar.** Solo reconocimiento y detección de voz, nunca reconocimiento de hablante. V1 | Incluye reconocimiento de hablante, que V4 cierra [R] |
| espnet/espnet, github.com/espnet/espnet | Caja de herramientas de investigación para habla. Python | 202611, 2026-10-23 (PyPI) | Apache 2.0 [V] | **Vigilar.** Referencia, no pieza de producción | Complejidad de investigación [R] |
| wenet-e2e/wenet, github.com/wenet-e2e/wenet | Reconocimiento orientado a producción. Python y C++ [R] | [NV] | Apache 2.0 [V] | **Vigilar.** Dispositivo y servidor. V1 | Modelos en español [NV] |
| huggingface/distil-whisper, github.com/huggingface/distil-whisper | Versiones destiladas de Whisper. Python | Ficha de distil-large-v3.5 actualizada 2026-04-13 (HF) | Código MIT [V]. Ficha del modelo MIT [V] | **Descartar para español por ahora.** No consta cobertura de español en lo leído [NV] | 756 millones de parámetros [V] |
| mozilla/DeepSpeech, github.com/mozilla/DeepSpeech | Motor de reconocimiento anterior. C++ y Python [R] | [NV] | MPL 2.0 [V] | **Descartar.** Copyleft por archivo y proyecto antiguo [R] | Sin modelos modernos en español [NV] |
| coqui-ai/STT, github.com/coqui-ai/STT | Derivado de DeepSpeech. C++ y Python [R] | [NV] | MPL 2.0 [V] | **Descartar** por las mismas razones | Mantenimiento [NV] |

**Recuento.** Veinte proyectos revisados: 16 aptos y 4 descartados (pyannote por política, DeepSpeech y Coqui STT por copyleft débil y obsolescencia, distil-whisper por falta de cobertura de español). De los aptos, solo faster-whisper, Silero VAD y Transformers.js se proponen para adoptar ya o tras prueba. Parakeet y Canary exigen aceptar CC BY 4.0 en pesos, una licencia que la política de licencias del catálogo no menciona y que el abogado debe confirmar.

### 2.1 Tamaños de modelo

| Modelo | Parámetros | Memoria leída | Dónde |
|---|---|---|---|
| Whisper tiny | 39 millones [V] | unos 1 GB de VRAM [V] | Dispositivo o servidor |
| Whisper base | 74 millones [V] | unos 1 GB [V] | Dispositivo o servidor |
| Whisper small | 244 millones [V] | unos 2 GB [V]. Con faster-whisper en CPU y int8: 1477 MB [V] | Servidor modesto |
| Whisper medium | 769 millones [V] | unos 5 GB [V] | Servidor con GPU |
| Whisper turbo | 809 millones [V] | unos 6 GB [V] | Servidor con GPU |
| Whisper large | 1550 millones [V] | unos 10 GB [V]. Faster-whisper large-v2 en GPU con int8: 2926 MB [V] | Servidor con GPU |
| Parakeet TDT 0.6B v3 | 627 millones [V] | al menos 2 GB de RAM [V] | Servidor |
| Voxtral Mini 3B | 4,68 mil millones [V] | unos 9,5 GB de GPU [V] | Servidor con GPU |

Los modelos de las tallas pequeñas son los únicos que cabrían en un dispositivo de gama baja, pero ninguna fuente leída da el tiempo ni el consumo en esos dispositivos [NV]. Esa medida es del piloto.

## 3. Análisis de imagen y detección de objetos

La nota de diseño separa F1, la integridad técnica de la foto, de F2, el reconocimiento de elementos, y de F3, la puntuación de calidad. F1 casi no necesita aprendizaje: nitidez, exposición y duplicados se resuelven con bibliotecas clásicas. La pieza que no existe hecha es la detección de recapturas de pantalla, para la que no se encontró ningún proyecto con licencia leída **[NV]**. Para F2 la oferta permisiva existe pero se evalúa con fotos propias, y los detectores de la familia YOLO de Ultralytics están bajo AGPL **[V]**.

Un hallazgo de licencia útil para la nota: Qwen2.5-VL-7B-Instruct declara Apache 2.0 y Qwen2.5-VL-3B-Instruct declara la licencia `qwen-research` **[V]**, que la ficha no desarrolla y que se trata como no comercial hasta leerla **[NV]**. La talla elegida decide si el modelo es apto. Los modelos de visión y lenguaje son además los más expuestos a texto malicioso dentro de la imagen, según la AEPD citada en la nota de diseño.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Hardware, riesgos y límites |
|---|---|---|---|---|---|
| opencv/opencv, github.com/opencv/opencv | Visión clásica: varianza del laplaciano para nitidez, histogramas para exposición. C++ con Python [R] | opencv-python 5.1.0.95, 2026-11-17 (PyPI) | Apache 2.0 [V] | **Adoptar.** F1 en servidor y, compilado a WebAssembly, en dispositivo [NV] | Ligero en CPU [R]. Umbrales por calibrar con fotos reales [por definir] |
| scikit-image/scikit-image, github.com/scikit-image/scikit-image | Filtros, medidas de calidad y exposición. Python | 0.26.0, 2025-12-20 (PyPI) | BSD-3 [V] | **Adoptar.** F1 | Solo servidor [R] |
| python-pillow/Pillow, github.com/python-pillow/Pillow | Lectura y recompresión de imágenes. Python | 13.0.0, 2026-10-16 (PyPI) | MIT-CMU en PyPI [R], texto del tipo HPND [V] | **Adoptar.** F1: degradaciones sintéticas y recompresión | Ninguno relevante |
| JohannesBuchner/imagehash, github.com/JohannesBuchner/imagehash | Huella perceptual para duplicados. Python | 4.3.2, 2025-02-01 (PyPI) | BSD-2 [V] | **Adoptar.** F1: duplicados y casi duplicados entre órdenes | Un duplicado exacto no detecta una foto distinta del mismo sitio |
| idealo/imagededup, github.com/idealo/imagededup | Detección de duplicados con huellas y redes convolucionales. Python | 0.3.3.post2, 2025-08-15 (PyPI) | Apache 2.0 [V] | **Adaptar.** F1, si las huellas simples no bastan | Pesos de la red descargados aparte, licencia [NV] |
| facebook/ThreatExchange (PDQ), github.com/facebook/ThreatExchange | Huella perceptual PDQ de Meta. C++ y Python [R] | pdqhash 0.2.8, 2025-05-28 (PyPI) | Repositorio BSD [V]. Envoltorio pdqhash MIT [R] | **Adaptar.** F1, alternativa a imagehash | El repositorio reúne varios componentes con otros términos posibles [NV] |
| MikeKovarik/exifr, github.com/MikeKovarik/exifr | Lectura de metadatos EXIF en el navegador y Node. JavaScript | 7.1.3, 2021-08-05 (npm) | MIT [V] | **Adoptar con reserva.** F1: leer antes de eliminar metadatos | Sin lanzamiento desde 2021. Una foto de cámara web suele llegar sin EXIF y el EXIF se falsifica, como dice la nota |
| hMatoba/Piexif, github.com/hMatoba/Piexif | Lectura y escritura de EXIF. Python | 1.1.3, 2019-07-01 (PyPI) | MIT [V] | **Vigilar.** F1 en servidor | Abandonado desde 2019 |
| exiftool/exiftool, github.com/exiftool/exiftool | Herramienta de metadatos de referencia. Perl [R] | pyexiftool 0.5.6, 2023-10-22 (PyPI) | El LICENSE del repositorio es GPL v3 [V]. El envoltorio pyexiftool declara GPLv3+ o BSD [R] | **Estudiar y reimplementar.** No entra en el producto | Solo como herramienta externa con aval legal |
| contentauth/c2pa-rs, github.com/contentauth/c2pa-rs | Credenciales de contenido C2PA, firma y verificación de procedencia. Rust | c2pa-python 0.39.0, 2026-11-12 (PyPI) | MIT o Apache 2.0 según README [V]. LICENSE-MIT leído [V]. LICENSE-APACE no se encontró en la ruta probada [NV] | **Vigilar.** F0: procedencia de la foto como alternativa o complemento a la firma propia | Firma procedencia, no detecta falsificación. Que los móviles de campo firmen [NV] |
| chaofengc/IQA-PyTorch, github.com/chaofengc/IQA-PyTorch | Métricas de calidad de imagen. Python | [NV] | PolyForm Noncommercial [V] | **Descartar** | Ya descartado en la nota |
| mlfoundations/open_clip, github.com/mlfoundations/open_clip | Clasificación sin ejemplos con imagen y texto. Python | open_clip_torch 4.2.2, 2026-11-10 (PyPI) | Código MIT [V]. Pesos con licencia propia por modelo [NV]. La ficha de openai/clip-vit-base-patch32 no declara licencia en su metadato [NV] | **Vigilar.** F2: comprobar si aparece un elemento | Precisión por elemento por medir con fotos propias |
| google/owlv2-base-patch16-ensemble, huggingface.co/google/owlv2-base-patch16-ensemble | Detección de objetos con texto libre. Python con Transformers | Ficha 2024-10-31 (HF) | Apache 2.0 [V] | **Adaptar.** F2 | 155 millones de parámetros [V]. Servidor [R] |
| google/siglip-base-patch16-224, huggingface.co/google/siglip-base-patch16-224 | Clasificación sin ejemplos. Python con Transformers | Ficha 2024-09-26 (HF) | Apache 2.0 [V] | **Adaptar.** F2 | 203 millones de parámetros [V] |
| PekingU/rtdetr_r50vd y lyuwenyu/RT-DETR, huggingface.co/PekingU/rtdetr_r50vd | Detector de objetos en tiempo real. Python | Ficha 2025-02-06 (HF) | Ficha Apache 2.0 [V]. Repositorio Apache 2.0 [V] | **Adaptar.** F2: detector propio afinado con fotos de pilotos | 43 millones de parámetros [V]. Hace falta etiquetar fotos |
| roboflow/rf-detr, github.com/roboflow/rf-detr | Detector de objetos. Python | rfdetr 1.12.1, 2026-11-12 (PyPI) | Código Apache 2.0 [V]. Pesos y modelos extra [NV] | **Vigilar.** F2 | Si alguna talla de pesos tiene otra licencia no se leyó [NV] |
| Megvii-BaseDetection/YOLOX, github.com/Megvii-BaseDetection/YOLOX | Detector de la familia YOLO con licencia permisiva. Python | [NV] | Apache 2.0 [V] | **Vigilar.** F2, alternativa a Ultralytics | Mantenimiento [NV] |
| open-mmlab/mmdetection, github.com/open-mmlab/mmdetection | Marco de detección. Python | mmdet 3.3.0, 2024-01-05 (PyPI) | Apache 2.0 [V] | **Vigilar.** F2 | Sin lanzamiento desde enero de 2024 |
| facebookresearch/detectron2, github.com/facebookresearch/detectron2 | Marco de detección y segmentación. Python | [NV] | Apache 2.0 [V] | **Vigilar.** F2 | Marco pesado [R] |
| PaddlePaddle/PaddleDetection, github.com/PaddlePaddle/PaddleDetection | Marco de detección. Python | [NV] | Apache 2.0 [V] | **Vigilar.** F2 | Ecosistema Paddle [R] |
| IDEA-Research/GroundingDINO, github.com/IDEA-Research/GroundingDINO | Detección con texto libre. Python | [NV] | Apache 2.0 [V]. Pesos [NV] | **Vigilar.** F2 | Pesos y mantenimiento [NV] |
| ultralytics/ultralytics, github.com/ultralytics/ultralytics | Detectores YOLO. Python | 8.4.218, 2026-11-23 (PyPI) | **AGPL v3** [V] | **Descartar** | Ya descartado en la nota |
| microsoft/Florence-2-base, huggingface.co/microsoft/Florence-2-base | Modelo pequeño de visión y lenguaje para detección y descripción. Python | Ficha 2025-08-04 (HF) | MIT [V] | **Adaptar.** F2 | 232 millones de parámetros [V]. Expuesto a texto dentro de la imagen |
| HuggingFaceTB/SmolVLM-Instruct, huggingface.co/HuggingFaceTB/SmolVLM-Instruct | Modelo pequeño de visión y lenguaje. Python | Ficha 2026-11-13 (HF) | Apache 2.0 [V] | **Adaptar.** F2 | 2,25 mil millones de parámetros [V] |
| vikhyatk/moondream2, huggingface.co/vikhyatk/moondream2 | Modelo pequeño de visión y lenguaje. Python | Ficha 2026-09-23 (HF) | Apache 2.0 [V] | **Adaptar.** F2 | 1,93 mil millones de parámetros [V] |
| Qwen/Qwen2.5-VL-7B-Instruct, huggingface.co/Qwen/Qwen2.5-VL-7B-Instruct | Modelo de visión y lenguaje. Python | Ficha 2025-04-06 (HF) | Apache 2.0 [V] | **Adaptar.** F2, solo en servidor | 8,29 mil millones de parámetros [V]. Necesita GPU |
| Qwen/Qwen2.5-VL-3B-Instruct, huggingface.co/Qwen/Qwen2.5-VL-3B-Instruct | Misma familia, talla pequeña | Ficha 2025-04-06 (HF) | `qwen-research` [V], términos no leídos [NV] | **Descartar** hasta leer la licencia | Trampa de licencia: la talla pequeña no es la misma que la grande |
| roboflow/supervision, github.com/roboflow/supervision | Utilidades de detección: métricas y anotación. Python | 0.32.1, 2026-11-24 (PyPI) | MIT [V], archivo LICENSE.md | **Adoptar.** F2: medir precisión y exhaustividad | Ninguno relevante |
| tesseract-ocr/tesseract, github.com/tesseract-ocr/tesseract | Reconocimiento de texto en imagen. C++ [R] | [NV] | Apache 2.0 [V] | **Adoptar tras prueba.** Detecta texto dentro de fotos, útil para pruebas de inyección y de pantallas | Calidad en español [NV] |
| PaddlePaddle/PaddleOCR, github.com/PaddlePaddle/PaddleOCR | Reconocimiento de texto en imagen. Python | [NV] | Apache 2.0 [V] | **Vigilar.** Igual que Tesseract | Ecosistema Paddle [R] |
| JaidedAI/EasyOCR, github.com/JaidedAI/EasyOCR | Reconocimiento de texto en imagen. Python | [NV] | Apache 2.0 [V] | **Vigilar.** Igual que Tesseract | Mantenimiento [NV] |
| microsoft/onnxruntime, github.com/microsoft/onnxruntime | Ejecución de modelos ONNX en servidor y dispositivo. C++ [R] | 1.32.0, 2026-11-13 (PyPI) | MIT en PyPI [R]. El archivo LICENSE no se encontró en la ruta probada, también hoy [NV] | **Adoptar tras leer** el LICENSE desde otra ruta | Base de la ejecución en dispositivo de varios proyectos de esta nota |

**Recuento.** Treinta y dos filas: 28 aptas y 4 descartadas (Ultralytics, ExifTool, IQA-PyTorch y Qwen2.5-VL-3B). Solo ocho se proponen para adoptar o adaptar de inmediato en F1: OpenCV, scikit-image, Pillow, imagehash, exifr y, cuando haga falta, imagededup, PDQ y c2pa. Para F2 hay opciones permisivas, pero ninguna se puede evaluar sin fotos etiquetadas por supervisores de clientes.

## 4. Anomalías en series y eventos

La nota separa la anomalía técnica, que describe dispositivos y es de bajo riesgo, de la de comportamiento, que describe personas y cae en perfiles. Este catálogo sigue esa línea. A1 son reglas deterministas y no necesita bibliotecas aprendidas: necesita pruebas de calidad de datos y un simulador. A2 y A3 usan estadística y modelos, siempre con la unidad de análisis en la zona, el dispositivo o el cliente y nunca en la persona.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Hardware, riesgos y límites |
|---|---|---|---|---|---|
| scikit-learn/scikit-learn, github.com/scikit-learn/scikit-learn | Aprendizaje automático clásico, con bosque de aislamiento, mediana y estadística robusta. Python | 1.9.1, 2026-09-10 (PyPI) | BSD-3, archivo COPYING [V] | **Adoptar.** A2 y A3 | CPU. Explicar un bosque de aislamiento es más difícil que explicar una regla, según la nota |
| yzhao062/pyod, github.com/yzhao062/pyod | Colección de detectores de anomalías. Python | 3.6.9, 2026-11-22 (PyPI) | BSD-2 [V] | **Adoptar.** A3 | CPU. Muchos detectores no son explicables [R] |
| deepcharles/ruptures, github.com/deepcharles/ruptures | Detección de cambios de nivel en series. Python | 1.1.10, 2025-09-10 (PyPI) | BSD-2 [V] | **Adoptar.** A2: cambios de nivel por zona y dispositivo | CPU. Necesita semanas de datos de piloto |
| stumpy-dev/stumpy, github.com/stumpy-dev/stumpy | Perfil matricial para anomalías y patrones en series. Python | 1.14.1, 2026-02-08 (PyPI) | BSD-3 [V] | **Adoptar.** A2 | CPU o GPU [R] |
| online-ml/river, github.com/online-ml/river | Aprendizaje en línea, con detectores de anomalías y deriva en flujo. Python | 0.27.0, 2026-11-13 (PyPI) | BSD-3 [V] | **Vigilar.** A2 y A3 en flujo, sin lotes | CPU |
| unit8co/darts, github.com/unit8co/darts | Previsión y detección de anomalías en series. Python | u8darts 0.41.0, 2026-02-10 (PyPI) | Apache 2.0 [V] | **Vigilar.** A3 | Dependencias pesadas [R] |
| Nixtla/statsforecast, github.com/Nixtla/statsforecast | Modelos estadísticos de previsión, rápidos. Python | 2.1.1, 2026-07-16 (PyPI) | Apache 2.0 [V] | **Vigilar.** L3: previsión de stock, con histórico que hoy no existe | CPU |
| sktime/sktime, github.com/sktime/sktime | Marco unificado de series temporales. Python | 1.3.0, 2026-11-08 (PyPI) | BSD-3 [V] | **Vigilar.** A2 y A3 | CPU |
| blue-yonder/tsfresh, github.com/blue-yonder/tsfresh | Extrae rasgos de series. Python | 0.21.2, 2026-05-31 (PyPI) | MIT [V] | **Vigilar.** A3: rasgos técnicos de eventos | CPU |
| facebook/prophet, github.com/facebook/prophet | Previsión con estacionalidad. Python | 1.5.0, 2026-10-05 (PyPI) | MIT [V] | **Vigilar.** A2: línea base con ritmo semanal, si se acumula histórico | Los turnos de noche y de jornada parcial rompen la estacionalidad simple |
| salesforce/Merlion, github.com/salesforce/Merlion | Biblioteca de series con detectores y evaluación. Python | salesforce-merlion 2.0.4, 2024-06-20 (PyPI) | BSD, archivo LICENSE [V] | **Vigilar.** Referencia de evaluación | Sin lanzamiento desde 2024 |
| microsoft/anomalydetector, github.com/microsoft/anomalydetector | Detector basado en residuo espectral. Python [R] | [NV] | MIT [V] | **Vigilar.** A2 | Mantenimiento [NV] |
| TimeEval/TimeEval, github.com/TimeEval/TimeEval | Marco reproducible para comparar detectores. Python | 1.5.0, 2025-05-12 (PyPI) | MIT [V] | **Adoptar.** A2 y A3: comparar métodos con el mismo método de evaluación | Sus conjuntos de datos no se leyeron [NV] |
| interpretml/interpret, github.com/interpretml/interpret | Modelos explicables, como los de impulso explicable. Python | 0.7.8, 2026-03-17 (PyPI) | MIT [V] | **Vigilar.** A3 con explicación nativa | CPU |
| shap/shap, github.com/shap/shap | Explicación de modelos con valores de Shapley. Python | 0.54.1, 2026-10-16 (PyPI) | MIT [V] | **Adoptar.** A3: motivos de un aviso | La nota ya avisa de la dificultad con bosques de aislamiento |
| marcotcr/lime, github.com/marcotcr/lime | Explicaciones locales de modelos. Python | 0.2.0.1, 2020-06-26 (PyPI) | BSD [V] | **Vigilar.** Alternativa a SHAP | Sin lanzamiento desde 2020 |
| evidentlyai/evidently, github.com/evidentlyai/evidently | Vigilancia de deriva y calidad de datos y modelos. Python | 0.7.23, 2026-09-11 (PyPI) | Apache 2.0 [V] | **Adoptar tras prueba.** A3: deriva | CPU |
| great-expectations/great_expectations, github.com/great-expectations/great_expectations | Pruebas declarativas de calidad de datos. Python | 1.25.0, 2026-11-12 (PyPI) | Apache 2.0 [V] | **Vigilar.** A1: contadores, huecos y secuencias como expectativas, aunque en SQL ya bastan | Puede sobrar para reglas simples de SQL |
| arundo/adtk, github.com/arundo/adtk | Detección de anomalías por reglas en series. Python | 0.6.2, 2020-04-17 (PyPI) | **MPL 2.0** [V] | **Descartar** | Copyleft por archivo y sin lanzamiento desde 2020 |
| linkedin/luminol, github.com/linkedin/luminol | Anomalías y correlación en series. Python | 0.4, 2017-12-11 (PyPI) | Apache 2.0 [V] | **Descartar** por abandono | Sin lanzamiento desde 2017 |
| SeldonIO/alibi-detect, github.com/SeldonIO/alibi-detect | Detección de anomalías y deriva. Python | 0.13.0, 2025-12-11 (PyPI) | **BSL 1.1** [V]. Cambio a Apache 2.0 cuatro años después de cada versión, y su uso adicional permitido excluye incorporarlo a productos vendidos [V] | **Descartar** | Ya descartado en la nota |
| twitter/AnomalyDetection, github.com/twitter/AnomalyDetection | Detección en series, paquete de R. R [R] | [NV] | **GPL v3** [V] | **Estudiar y reimplementar** | Copyleft fuerte |
| deepchecks/deepchecks, github.com/deepchecks/deepchecks | Pruebas de validación de modelos y datos. Python | 0.19.1, 2024-12-15 (PyPI) | **AGPL** [V] | **Estudiar y reimplementar** | Copyleft de red |

**Recuento.** Veintitrés filas: 18 aptas y 5 descartadas o solo para estudio (ADTK, Luminol, Alibi Detect, Twitter AnomalyDetection y Deepchecks). Para A1 no hace falta ninguna: son reglas en SQL con un simulador de fallos escrito por OpskrOn, como ya dice el informe G. Para A2 hay base permisiva madura en scikit-learn, ruptures y STUMPY. A3 queda cerrado por la nota hasta contar con datos y dictamen. Ninguna biblioteca sustituye la etiqueta del supervisor, que es el verdadero cuello de botella.

## 5. Modelos de lenguaje abiertos, marcos de ejecución y robustez frente a inyección

Aquí hay tres tablas porque son tres decisiones distintas: con qué se ejecuta, qué pesos se usan y con qué se prueba. La licencia de un modelo no es la de su código: se leyó en el encabezado de cada ficha y se anota como licencia de pesos. El requisito de servidor propio en la UE no lo cumple ningún proyecto por sí mismo. Lo cumple el hospedaje, que es una decisión del propietario, y por eso la columna de hardware solo anota lo leído.

### 5.1 Marcos de ejecución en servidor propio

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Hardware, riesgos y límites |
|---|---|---|---|---|---|
| ollama/ollama, github.com/ollama/ollama | Ejecuta modelos en local con una API sencilla. Go | v0.40.18, 2026-11-24 (proxy de Go) | MIT [V] | **Adoptar** para desarrollo y pruebas | Pensado para un puesto, no para carga de producción [R] |
| vllm-project/vllm, github.com/vllm-project/vllm | Servidor de alto rendimiento para modelos de lenguaje. Python | 0.34.0, 2026-11-16 (PyPI) | Apache 2.0 [V] | **Adoptar** para producción en GPU. V1 con Voxtral y P3, P7 | GPU de NVIDIA, memoria según modelo [R]. La ficha de Voxtral lo recomienda [V] |
| ggml-org/llama.cpp, github.com/ggml-org/llama.cpp | Ejecuta modelos cuantizados en CPU o GPU. C++ | [NV] | MIT [V] | **Vigilar.** Servidor sin GPU | Velocidad en CPU [NV] |
| huggingface/text-generation-inference, github.com/huggingface/text-generation-inference | Servidor de inferencia. Rust y Python [R] | [NV] | Apache 2.0 [V] | **Vigilar.** Alternativa a vLLM | Estado de mantenimiento [NV] |
| sgl-project/sglang, github.com/sgl-project/sglang | Servidor de inferencia. Python | 0.5.23, 2026-10-30 (PyPI) | Apache 2.0 [V] | **Vigilar.** Alternativa a vLLM | GPU [R] |
| mudler/LocalAI, github.com/mudler/LocalAI | Servidor compatible con la API de OpenAI que reúne varios motores. Go [R] | [NV] | MIT [V] | **Vigilar.** Una sola puerta para voz, imagen y texto | Mantenimiento [NV] |

### 5.2 Modelos de lenguaje y de incrustación

| Modelo y URL oficial | Qué es | Actividad reciente | Licencia de pesos | Decisión y peldaño | Tamaño y límites |
|---|---|---|---|---|---|
| mistralai/Mistral-Small-3.2-24B-Instruct-2506, huggingface.co/mistralai/Mistral-Small-3.2-24B-Instruct-2506 | Instrucciones multilingüe de Mistral, empresa de la UE | Ficha 2025-12-22 (HF) | Apache 2.0 [V] | **Adaptar** si el servidor lo admite. P2, P3, P7, O1 | 24 mil millones de parámetros [V]. Español en la etiqueta [R], calidad [NV] |
| mistralai/Mistral-7B-Instruct-v0.3, huggingface.co/mistralai/Mistral-7B-Instruct-v0.3 | Instrucciones pequeño | Ficha 2025-12-03 (HF) | Apache 2.0 [V] | **Adaptar.** Opción más barata | 7,25 mil millones [V]. Español [NV] |
| Qwen/Qwen3-8B, huggingface.co/Qwen/Qwen3-8B | Modelo de propósito general | Ficha 2025-07-26 (HF) | Apache 2.0 [V] | **Adaptar** | 8,19 mil millones [V]. Español [NV] |
| Qwen/Qwen2.5-7B-Instruct, huggingface.co/Qwen/Qwen2.5-7B-Instruct | Instrucciones | Ficha 2025-01-12 (HF) | Apache 2.0 [V] | **Vigilar** | 7,6 mil millones [V] |
| openai/gpt-oss-20b, huggingface.co/openai/gpt-oss-20b | Modelo de pesos abiertos de OpenAI | Ficha 2025-08-26 (HF) | Apache 2.0 [V] | **Vigilar** | 20,9 mil millones [V]. Español [NV] |
| microsoft/phi-4, huggingface.co/microsoft/phi-4 | Modelo de tamaño medio | Ficha 2026-07-14 (HF) | MIT [V] | **Vigilar** | 14,7 mil millones [V]. Español [NV] |
| allenai/OLMo-2-1124-7B-Instruct, huggingface.co/allenai/OLMo-2-1124-7B-Instruct | Modelo con datos y entrenamiento abiertos, auditable | Ficha 2025-01-06 (HF) | Apache 2.0 [V] | **Vigilar.** Útil si se exige trazabilidad de datos | 7,3 mil millones [V]. Español pobre [NV] |
| swiss-ai/Apertus-8B-Instruct-2509, huggingface.co/swiss-ai/Apertus-8B-Instruct-2509 | Modelo abierto europeo, entrenado en Suiza | Ficha 2026-07-17 (HF) | Apache 2.0 [V] | **Vigilar** | 8,05 mil millones [V]. Español [NV] |
| BSC-LT/salamandra-7b-instruct, huggingface.co/BSC-LT/salamandra-7b-instruct | Modelo del Barcelona Supercomputing Center con lenguas de España | Ficha 2025-10-22 (HF) | Apache 2.0 [V] | **Adaptar.** Candidato para español de España | 7,77 mil millones [V]. Calidad [NV] |
| BSC-LT/ALIA-40b, huggingface.co/BSC-LT/ALIA-40b | Modelo público español de 40 mil millones | Ficha 2025-10-22 (HF) | Apache 2.0 [V] | **Vigilar** | 40,4 mil millones [V]: exige GPU grande. Variante de instrucciones [NV] |
| HuggingFaceTB/SmolLM3-3B, huggingface.co/HuggingFaceTB/SmolLM3-3B | Modelo pequeño | Ficha 2025-09-10 (HF) | Apache 2.0 [V] | **Vigilar.** Tareas simples o dispositivo | 3,08 mil millones [V] |
| BAAI/bge-m3, huggingface.co/BAAI/bge-m3 | Incrustaciones multilingües para búsqueda en manuales | Ficha 2024-07-03 (HF) | MIT [V] | **Adaptar.** P7 | Español [NV]. Se mide con MTEB |
| intfloat/multilingual-e5-large y multilingual-e5-small, huggingface.co/intfloat/multilingual-e5-large | Incrustaciones multilingües | Fichas 2026-04-02 (HF) | MIT [V] | **Adaptar.** P7 | 560 y 118 millones [V] |
| sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2, huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2 | Incrustaciones pequeñas | Ficha 2026-01-28 (HF) | Apache 2.0 [V] | **Adaptar.** P7 en dispositivo | 118 millones [V] |
| Alibaba-NLP/gte-multilingual-base, huggingface.co/Alibaba-NLP/gte-multilingual-base | Incrustaciones multilingües | Ficha 2026-11-21 (HF) | Apache 2.0 [V] | **Vigilar.** P7 | 305 millones [V] |
| mistralai/Ministral-8B-Instruct-2410, huggingface.co/mistralai/Ministral-8B-Instruct-2410 | Modelo pequeño de Mistral | Ficha 2025-07-31 (HF) | Licencia `mrl` de investigación [V] | **Descartar** | Licencia de investigación, términos no leídos [NV] |
| meta-llama/Llama-3.1-8B-Instruct, huggingface.co/meta-llama/Llama-3.1-8B-Instruct | Modelo de Meta | Ficha 2024-09-25 (HF) | Licencia propia `llama3.1`, acceso con solicitud manual [V] | **Descartar** por no ser permisiva | Condiciones de uso propias, no leídas [NV] |
| google/gemma-3-12b-it, huggingface.co/google/gemma-3-12b-it | Modelo de Google | Ficha 2025-03-21 (HF) | Términos `gemma`, acceso con solicitud manual [V] | **Descartar** por no ser permisiva | Términos no leídos [NV] |
| openGPT-X/Teuken-7B-instruct-research-v0.4, huggingface.co/openGPT-X/Teuken-7B-instruct-research-v0.4 | Modelo europeo de investigación | Ficha 2025-01-07 (HF) | `other`, y el nombre dice «research» [V] | **Descartar** hasta leer los términos | Términos [NV] |

### 5.3 Pruebas de robustez frente a inyección de instrucciones

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Límites |
|---|---|---|---|---|---|
| NVIDIA/garak, github.com/NVIDIA/garak | Escáner de vulnerabilidades de modelos de lenguaje. Python | 0.17.1, 2026-10-16 (PyPI) | Apache 2.0 [V] | **Adoptar.** Pruebas de manipulación por versión de cada tarea | Ejecutarlo contra la pasarela y no contra producción |
| Azure/PyRIT, github.com/Azure/PyRIT | Marco de pruebas adversarias. Python | pyrit 1.2.1, 2026-11-16 (PyPI) | MIT [V] | **Adoptar** | Necesita un modelo evaluador, con coste |
| ethz-spylab/agentdojo, github.com/ethz-spylab/agentdojo | Banco de pruebas de inyección contra agentes con herramientas. Python | 0.1.35, 2025-10-27 (PyPI) | MIT [V] | **Adaptar.** Alineado con la regla de 2 de la AEPD | Escenarios en inglés y de otros dominios [R] |
| microsoft/BIPIA, github.com/microsoft/BIPIA | Banco de inyección indirecta. Python [R] | [NV] | Código MIT [V]. **Algunos conjuntos de datos CC BY-SA 4.0** [V] | **Adaptar** el código y no los datos con compartir igual | Los conjuntos de resumen y de preguntas sobre web exigen descargar la fuente aparte [V] |
| meta-llama/PurpleLlama, github.com/meta-llama/PurpleLlama | CyberSecEval y otras pruebas de seguridad. Python [R] | [NV] | El README dice que las pruebas son MIT y los modelos usan la licencia de Llama [V], pero el LICENSE de la raíz es el de Llama 3.2 [V] | **Adaptar** solo las pruebas, con aval legal. **Descartar** Llama Guard y Prompt Guard | Licencia mixta en el mismo repositorio |
| lakeraai/pint-benchmark, github.com/lakeraai/pint-benchmark | Banco de pruebas de detectores de inyección. Python [R] | [NV] | MIT [V] | **Vigilar** | Qué datos publica el repositorio no se leyó [NV] |
| protectai/deberta-v3-base-prompt-injection-v2, huggingface.co/protectai/deberta-v3-base-prompt-injection-v2 | Clasificador de inyección | Ficha 2026-07-09 (HF) | Apache 2.0 [V] | **Adaptar** como una capa más, nunca la única | 184 millones de parámetros [V]. Español [NV] |
| ibm-granite/granite-guardian-3.3-8b, huggingface.co/ibm-granite/granite-guardian-3.3-8b | Modelo de salvaguarda | Ficha 2025-09-09 (HF) | Apache 2.0 [V] | **Vigilar** | 8,17 mil millones [V] |
| Qwen/Qwen3Guard-Gen-8B, huggingface.co/Qwen/Qwen3Guard-Gen-8B | Modelo de salvaguarda | Ficha 2025-11-07 (HF) | Apache 2.0 [V] | **Vigilar** | 8,19 mil millones [V] |
| meta-llama/Llama-Prompt-Guard-2-86M, huggingface.co/meta-llama/Llama-Prompt-Guard-2-86M | Clasificador de inyección de Meta | Ficha 2025-04-29 (HF) | Licencia de Llama 4, acceso con solicitud manual [V] | **Descartar** | No permisiva |

El proyecto promptfoo, que también ejecuta casos de intrusión, figura en la sección 8 con la evaluación.

**Recuento de la categoría.** Treinta y cinco filas, con 6 marcos, 19 modelos y 10 pruebas de robustez. Quedan **30 aptas y 5 descartadas** (Ministral, Llama 3.1, Gemma 3, Teuken y Prompt Guard 2), y la fila de PurpleLlama se cuenta apta solo para sus pruebas, sin sus modelos de Llama. La conclusión práctica es que hay modelos suficientes con licencia permisiva para servidor propio, y los que más conocen son los grandes de la UE y de BSC. Qué modelo da calidad suficiente en español para cada tarea no se leyó **[NV]** y se decide con un banco de evaluación propio.

## 6. Pasarela y gobierno de IA, redacción de datos personales y topes de coste

La nota de diseño ya propone adaptar LiteLLM tras una prueba de tres días y, como plan B, construir una pasarela fina sobre Postgres. Este catálogo añade alternativas y un hallazgo que afecta a la redacción en español: Presidio, la pieza para reconocer datos personales, depende de modelos de lenguaje natural, y los modelos en español de spaCy declaran licencia GPL 3.0 en sus fichas de Hugging Face **[V]**. Eso los deja fuera del producto. La alternativa es un reconocedor propio con reglas para el NIF y teléfonos más un modelo de reconocimiento de entidades con licencia permisiva, pero el único candidato leído, MMG/xlm-roberta-large-ner-spanish, no declara licencia en su metadato **[NV]**, y la ficha de PlanTL-GOB-ES/roberta-base-bne-capitel-ner devolvió un error de acceso **[NV]**.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Límites |
|---|---|---|---|---|---|
| BerriAI/litellm, github.com/BerriAI/litellm | Pasarela con API unificada, claves y presupuestos. Python | 1.110.3, 2026-11-24 (PyPI) | MIT salvo la carpeta `litellm/enterprise`, según su LICENSE [V] | **Adaptar** tras la prueba de tres días de la nota | Si los topes por trabajador y por tarea están en la parte libre no se leyó [NV] |
| Portkey-AI/gateway, github.com/Portkey-AI/gateway | Pasarela de IA con enrutado y barreras. TypeScript [R] | @portkey-ai/gateway 1.15.2, 2026-01-12 (npm) | MIT [V] | **Vigilar.** Alternativa a LiteLLM | Servicios de pago asociados [R] |
| envoyproxy/ai-gateway, github.com/envoyproxy/ai-gateway | Pasarela sobre Envoy. Go | v1.3.0, 2026-11-18 (proxy de Go) | Apache 2.0 [V] | **Vigilar.** Si se despliega Envoy | Complejidad operativa [R] |
| Kong/kong, github.com/Kong/kong | Pasarela de API general. Lua y Go [R] | [NV] | Apache 2.0 [V] | **Vigilar.** Sus complementos de IA no se leyeron [NV] | Sobredimensionada para empezar [R] |
| TensorZero/tensorzero, github.com/TensorZero/tensorzero | Pasarela con registro, evaluación y optimización. Rust [R] | 2026.6.0, 2026-06-04 (PyPI) | Apache 2.0 [V] | **Vigilar.** Reúne pasarela y observabilidad | Madurez [NV] |
| Helicone/helicone, github.com/Helicone/helicone | Observabilidad y pasarela. TypeScript [R] | [NV] | Apache 2.0 [V] | **Vigilar** | Almacena contenido, que la nota quiere evitar |
| langfuse/langfuse, github.com/langfuse/langfuse | Trazas, evaluaciones y registros de LLM. TypeScript [R] | SDK 5.2.0, 2026-11-05 (PyPI). Servidor [NV] | MIT salvo carpetas `ee`, `web/src/ee` y `worker/src/ee` [V] | **Vigilar** | Guarda contenido de las trazas |
| comet-ml/opik, github.com/comet-ml/opik | Observabilidad y evaluación. Python y Java [R] | 2.3.1, 2026-11-24 (PyPI) | Apache 2.0 [V] | **Vigilar** | Almacena contenido |
| traceloop/openllmetry, github.com/traceloop/openllmetry | Instrumentación OpenTelemetry para LLM. Python | [NV] | Apache 2.0 [V] | **Vigilar.** Si se usa OpenTelemetry | Captura contenido salvo que se desactive [R] |
| mlflow/mlflow, github.com/mlflow/mlflow | Seguimiento de experimentos y evaluación. Python | 3.18.0, 2026-11-03 (PyPI) | Apache 2.0 [V] | **Vigilar.** Registro de versiones de modelo y evaluaciones | Pesado para empezar [R] |
| microsoft/presidio, github.com/microsoft/presidio | Detección y redacción de datos personales, con reconocedor del NIF español según la nota. Python | presidio-analyzer 2.2.366, 2026-10-27 (PyPI) | MIT [V] | **Adaptar** tras prueba. La nota ya lo propone | Depende de un modelo de lenguaje natural: **los de spaCy en español son GPL 3.0** [V]. Precisión de nombres y teléfonos en español sin medir [NV] |
| spacy/es_core_news_md y es_core_news_sm, huggingface.co/spacy/es_core_news_md | Modelos de spaCy en español | Fichas 2023-10-10 (HF) | **GPL 3.0** [V] | **Descartar** para el producto | No se incorporan modelos GPL |
| MMG/xlm-roberta-large-ner-spanish, huggingface.co/MMG/xlm-roberta-large-ner-spanish | Reconocimiento de entidades en español | Ficha 2023-06-05 (HF) | No declarada en el metadato [NV] | **Pendiente** hasta leer la tarjeta completa | 559 millones de parámetros [V] |
| protectai/llm-guard, github.com/protectai/llm-guard | Filtros de entrada y salida, con anonimización. Python | 0.3.16, 2025-05-19 (PyPI) | MIT [V] | **Vigilar** | Último lanzamiento de mayo de 2025 |
| NVIDIA/NeMo-Guardrails, github.com/NVIDIA/NeMo-Guardrails | Barreras programables para modelos de lenguaje. Python | nemoguardrails 0.25.0, 2026-11-19 (PyPI) | Apache 2.0 [V] | **Vigilar.** Etapa de validación de la pasarela | Añade latencia y dependencia [R] |
| guardrails-ai/guardrails, github.com/guardrails-ai/guardrails | Validación de salidas contra esquemas. Python | 0.11.0, 2026-08-14 (PyPI) | Apache 2.0 [V] | **Vigilar.** Etapa 6 de la pasarela | El esquema se puede validar sin ella [R] |
| Arize-ai/phoenix, github.com/Arize-ai/phoenix | Observabilidad de LLM | [NV] | **Elastic License 2.0** [V] | **Descartar** | No es de código abierto según la política |
| scrubadub/scrubadub, github.com/scrubadub/scrubadub | Limpieza de datos personales en texto. Python | 2.0.1, 2023-09-01 (PyPI) | MIT en PyPI [R]. LICENSE no encontrado en la ruta probada [NV] | **Descartar** por abandono | Sin lanzamiento desde 2023 |
| lunary-ai/lunary, github.com/lunary-ai/lunary | Observabilidad de LLM | [NV] | LICENSE no encontrado en la ruta probada [NV] | **Pendiente.** No se adopta | Licencia sin leer |

**Recuento.** Diecinueve filas: 14 aptas, 3 descartadas (Phoenix, los modelos de spaCy y scrubadub) y 2 pendientes por licencia sin leer (el reconocedor de entidades en español y Lunary). La pasarela puede arrancar con LiteLLM o con el plan B de Postgres. Redactar datos personales en español **no tiene hoy una pieza lista y permisiva**: es el hueco más importante de esta categoría.

## 7. Sistemas abiertos parecidos a OpskrOn

Esta categoría sirve para estudiar el modelo de datos y los flujos, no para copiar código. Los proyectos con AGPL, GPL o BSL se leen y se reimplementan. La lectura da una conclusión negativa sobre el encargo: de todos los sistemas leídos, **ninguno muestra funciones de IA en lo leído**. El README de Atlas CMMS no menciona IA **[V, por ausencia de coincidencias]**, y SuperCMMS lista «mantenimiento predictivo» entre sus componentes pero advierte que es un proyecto en desarrollo con solo el código del servidor **[V]**. Eso no prueba que otros sistemas no tengan IA, porque no se leyó su documentación **[NV]**. Para el diseño de la capa de IA, estos sistemas aportan sobre todo el modelo de órdenes, activos, turnos y visitas, que es lo que la nota llama el libro de eventos de L1 a L3. No se encontró ni se buscó de nuevo un proyecto de rondas de vigilancia con puntos de control **[NV]**.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Límites |
|---|---|---|---|---|---|
| grashjs/cmms, Atlas CMMS, github.com/grashjs/cmms | Mantenimiento: órdenes, activos y aplicación móvil. Java y TypeScript [R] | [NV] | **AGPL v3** [V] | **Estudiar y reimplementar.** Modelo de órdenes y activos para L3. Sin IA visible | Copyleft de red |
| frappe/erpnext, github.com/frappe/erpnext | ERP completo, con mantenimiento de activos. Python | [NV] | **GPL v3**, archivo license.txt [V] | **Estudiar y reimplementar** | IA [NV] |
| frappe/hrms, github.com/frappe/hrms | Turnos, asistencia y recursos humanos. Python | [NV] | **GPL v3**, archivo license.txt [V] | **Estudiar y reimplementar.** Turnos y asistencia, para el módulo de cuadrantes | IA [NV] |
| odoo/odoo, github.com/odoo/odoo | ERP modular, con asistencia y mantenimiento. Python | [NV] | LGPL v3 en la edición Community [V] | **Estudiar y reimplementar.** Kiosco como dispositivo con token | La edición Enterprise es propietaria [R] |
| orangehrm/orangehrm, github.com/orangehrm/orangehrm | Recursos humanos y asistencia. PHP [R] | [NV] | **GPL v3** [V] | **Estudiar y reimplementar** | IA [NV] |
| kimai/kimai, github.com/kimai/kimai | Registro de horas. PHP [R] | [NV] | **AGPL v3** [V] | **Estudiar y reimplementar** | Copyleft de red |
| solidtime-io/solidtime, github.com/solidtime-io/solidtime | Registro de horas moderno. PHP y Vue [R] | [NV] | **AGPL v3** [V] | **Estudiar y reimplementar** | Copyleft de red |
| snipe/snipe-it, github.com/snipe/snipe-it | Inventario de activos informáticos. PHP [R] | [NV] | **AGPL v3** [V] | **Estudiar y reimplementar.** Asignación, devolución y baja de activos, para L1 de logística | Copyleft de red |
| dolibarr/dolibarr, github.com/dolibarr/dolibarr | ERP y CRM. PHP [R] | [NV] | **GPL v3**, archivo COPYING [V] | **Estudiar y reimplementar** | IA [NV] |
| frappe/helpdesk, github.com/frappe/helpdesk | Atención al cliente. Python | [NV] | **AGPL v3** [V] | **Estudiar y reimplementar.** Soporte de primer nivel O1 | IA [NV] |
| SuperCMMS/CMMS, github.com/SuperCMMS/CMMS | Código del servidor de un mantenimiento gratuito, con mantenimiento predictivo anunciado. Lenguaje [NV] | [NV] | MIT [V] | **Adaptar** el esquema de base de datos si resulta útil. Estudiar el modelo | Proyecto en desarrollo, el README dice que aún no hay primera versión [V]. Sin interfaz |
| InvenTree/InvenTree, github.com/InvenTree/InvenTree | Inventario de piezas, existencias y proveedores. Python | [NV] | MIT [V] | **Adaptar.** L1 y L2 de logística: trazabilidad de equipos por identificador | IA [NV] |
| traccar/traccar, github.com/traccar/traccar | Servidor de seguimiento GPS con geocercas y eventos. Java [R] | v6.16.0, 2026-09-27 (proxy de Go) | Apache 2.0 [V] | **Adaptar.** Modelo de geocercas y eventos para Pulse | Pensado para vehículos y no para presencia [R] |
| tcedi/tcedi-ovms, github.com/tcedi/tcedi-ovms | Gestión de visitantes. Lenguaje [NV] | [NV]; la fecha de creación es 2016 según un directorio [R] | Apache 2.0 [V] | **Adaptar.** Modelo de visitas y credenciales de L5 | Antiguo y de mantenimiento incierto |
| neozhu/visitormanagement, github.com/neozhu/visitormanagement | Gestión de visitantes con registro de entrada y salida. Lenguaje [NV] | [NV] | Apache 2.0 [V] | **Adaptar** | Mantenimiento [NV] |
| djsincla/visitas, github.com/djsincla/visitas | Registro de visitantes en un contenedor. JavaScript [R] | [NV] | Apache 2.0 [V] | **Adaptar** | Mantenimiento [NV] |
| thingsboard/thingsboard, github.com/thingsboard/thingsboard | Plataforma de IoT con reglas y alarmas. Java [R] | [NV] | **BSL 1.1** para la versión 4.4.0 o posterior [V] | **Descartar** | Una versión anterior con otra licencia no se leyó [NV] |
| ozzi-/EasyVisit, github.com/ozzi-/EasyVisit | Registro de visitantes con avisos | [NV] | LICENSE no encontrado. Un directorio señala un archivo de condiciones de uso, no una licencia abierta [R] | **Descartar** | Licencia sin leer |

**Recuento.** Dieciocho filas: 6 aptas para adaptar (SuperCMMS, InvenTree, Traccar y los tres sistemas de visitantes), 10 para estudiar y reimplementar y 2 descartadas (ThingsBoard por BSL y EasyVisit por falta de licencia). Ninguna alimenta directamente un peldaño de IA. La mayor utilidad es acortar el diseño del modelo de datos de L1, L3 y L5.

## 8. Herramientas de evaluación y de etiquetado de datos

La evaluación es el requisito que la nota pone antes de cualquier peldaño: un conjunto de oro bloqueado, con dueño humano, que ningún agente edita. Estas herramientas miden, pero no dan etiquetas ni deciden umbrales. Hay dos trampas de licencia: la biblioteca krippendorff, tentadora para medir el acuerdo entre inspectores, es GPL 3.0 **[V]**, y la herramienta de etiquetado de audio audino es CC BY-NC **[V]**.

| Proyecto y URL oficial | Qué hace y lenguaje | Actividad reciente | Licencia | Decisión y peldaño | Límites |
|---|---|---|---|---|---|
| promptfoo/promptfoo, github.com/promptfoo/promptfoo | Casos versionados, comparación de versiones y pruebas de intrusión. TypeScript | 0.126.0, 2026-11-18 (npm) | MIT [V] | **Adoptar.** Evaluación de cada tarea y cambios de modelo o de prompt | Parte de sus funciones puede ser de pago [NV] |
| jitsi/jiwer, github.com/jitsi/jiwer | Error de palabras y de caracteres. Python | 4.0.0, 2025-06-19 (PyPI) | Apache 2.0 [V] | **Adoptar.** V1 | Ninguno relevante |
| EleutherAI/lm-evaluation-harness, github.com/EleutherAI/lm-evaluation-harness | Evaluación de modelos de lenguaje sobre bancos estándar. Python | lm-eval 0.4.13, 2026-08-31 (PyPI) | MIT [V] | **Vigilar.** Elegir modelo | Bancos generales, no del dominio |
| openai/evals, github.com/openai/evals | Marco de evaluación. Python | [NV] | MIT [V], con mención a Creative Commons en el archivo | **Vigilar** | Mantenimiento [NV] |
| UKGovernmentBEIS/inspect_ai, github.com/UKGovernmentBEIS/inspect_ai | Evaluación de modelos y agentes. Python | 0.3.292, 2026-11-23 (PyPI) | MIT [V] | **Adoptar tras prueba.** Evaluación y pruebas de agentes | Curva de uso |
| confident-ai/deepeval, github.com/confident-ai/deepeval | Pruebas unitarias para respuestas de modelos. Python | 4.3.5, 2026-11-24 (PyPI) | Apache 2.0 [V] | **Vigilar** | Usa un modelo como juez, con coste y sesgo [R] |
| explodinggradients/ragas, github.com/explodinggradients/ragas | Evaluación de búsqueda con generación. Python | 0.4.4, 2026-11-14 (PyPI) | Apache 2.0 [V] | **Vigilar.** P7 | Modelo juez [R] |
| truera/trulens, github.com/truera/trulens | Evaluación y trazas. Python | 2.16.0, 2026-10-19 (PyPI) | MIT [V] | **Vigilar** | Modelo juez [R] |
| huggingface/evaluate, github.com/huggingface/evaluate | Métricas estándar. Python | 0.4.6, 2025-09-18 (PyPI) | Apache 2.0 [V] | **Vigilar** | Poca actividad desde 2025 |
| embeddings-benchmark/mteb, github.com/embeddings-benchmark/mteb | Banco de incrustaciones, incluido el español. Python | 2.27.22, 2026-11-23 (PyPI) | Apache 2.0 [V] | **Adoptar tras prueba.** Elegir el modelo de P7 | Los datos de cada tarea tienen sus licencias [NV] |
| Giskard-AI/giskard, github.com/Giskard-AI/giskard | Pruebas de calidad y seguridad de modelos. Python | 3.0.1, 2026-10-02 (PyPI) | Apache 2.0 [V] | **Vigilar** | Dos repositorios con el mismo nombre, conviene leer cuál es el vigente |
| cleanlab/cleanlab, github.com/cleanlab/cleanlab | Detecta errores en etiquetas. Python | 2.9.0, 2026-01-13 (PyPI) | Apache 2.0 en el archivo LICENSE y en PyPI [V] | **Adoptar tras prueba.** Calidad de etiquetas de supervisores | La licencia anterior del proyecto no se verificó |
| HumanSignal/label-studio, github.com/HumanSignal/label-studio | Etiquetado de imagen, audio y texto. Python | 1.23.2, 2026-09-29 (PyPI) | Apache 2.0 [V] | **Adoptar.** Etiquetas de F1, F2, F3 y V1. Ya citado en la nota | Funciones de empresa de pago [R] |
| cvat-ai/cvat, github.com/cvat-ai/cvat | Anotación de imagen y vídeo con cajas. Python y TypeScript [R] | [NV] | MIT [V] | **Adoptar tras prueba.** Cajas para F2 | Despliegue pesado [R] |
| argilla-io/argilla, github.com/argilla-io/argilla | Etiquetado de texto y revisión de respuestas de modelos. Python | 2.8.0, 2025-03-10 (PyPI) | Apache 2.0 [V] | **Vigilar** | Poca actividad desde marzo de 2025 |
| doccano/doccano, github.com/doccano/doccano | Etiquetado de texto. Python | 1.8.4, 2023-07-20 (PyPI) | MIT [V] | **Vigilar** | Sin lanzamiento desde 2023 |
| HumanSignal/labelImg y tzutalin/labelImg, github.com/HumanSignal/labelImg | Cajas sobre imágenes. Python [R] | [NV] | MIT [V] | **Vigilar** | Mantenimiento [NV] |
| midas-research/audino, github.com/midas-research/audino | Etiquetado de audio | [NV] | **CC BY-NC 4.0** [V] | **Descartar** | No comercial |
| fkiraly/krippendorff y paquete krippendorff, pypi.org/project/krippendorff | Coeficiente alfa de Krippendorff. Python | 0.9.0, 2026-10-07 (PyPI) | **GPL 3.0 o posterior** [V, metadato de PyPI] | **Descartar.** Medir el acuerdo con el kappa de Cohen de scikit-learn, BSD-3, o con código propio | Copyleft fuerte. Repositorio no leído [NV] |

**Recuento.** Diecinueve filas: 17 aptas y 2 descartadas. La mayor parte de las herramientas son permisivas y están activas, y eso hace de la evaluación y el etiquetado la categoría con menos riesgo de licencia. El límite es otro: los jueces automáticos de DeepEval, Ragas y TruLens usan un modelo de lenguaje que introduce coste y sesgo, y ninguna herramienta decide cuándo un peldaño es lo bastante bueno.

## 9. Resumen de aptos por categoría

| Categoría | Filas | Aptas | Descartadas, solo estudio o pendientes |
|---|---|---|---|
| 1. Voz | 20 | 16 | 4 |
| 2. Imagen y objetos | 32 | 28 | 4 |
| 3. Anomalías | 23 | 18 | 5 |
| 4. Modelos, marcos y robustez | 35 | 30 | 5 |
| 5. Pasarela y gobierno | 19 | 14 | 5 (3 descartadas y 2 pendientes) |
| 6. Sistemas parecidos | 18 | 6 aptas y 10 para estudiar | 2 |
| 7. Evaluación y etiquetado | 19 | 17 | 2 |

«Apta» no quiere decir «se adopta». Es el conjunto de proyectos cuya licencia leída no impide usarlos. De las 166 filas, solo una parte pequeña entra en la pila mínima de la sección 10.

## 10. Pila mínima recomendada y qué decidiría un experto humano

La recomendación sigue el orden de riesgo de la nota: V0, A0, A1 y F1 primero, después V1, y nada de F2, F3 ni A3 hasta tener datos y dictamen.

**Peldaños que no necesitan IA ni modelos.** V0 usa las voces del dispositivo. A0 y A1 son reglas en SQL sobre el libro, con un simulador de dispositivos con fallos inyectados que escribe OpskrOn, con un dueño humano distinto del que escribe las reglas, como ya dice el informe G. Para A1 se puede usar great_expectations si se quiere declarar las reglas como datos, pero no es imprescindible.

**F1, integridad técnica de la foto.** OpenCV y scikit-image para nitidez y exposición, Pillow para recompresión y degradaciones sintéticas, imagehash o PDQ para duplicados y exifr para leer los metadatos antes de eliminarlos. Se añade c2pa solo si se decide que la procedencia firmada por el móvil complementa la firma propia. Todo corre en CPU, sin GPU, y los umbrales quedan **[por definir]** hasta tener fotos reales de varios centros.

**V1, dictado con confirmación, solo tras la decisión 2 de la nota.** En el servidor propio en la UE: faster-whisper con el modelo small o medium, Silero VAD para recortar silencio y un contenedor o envoltorio mínimo. Small funciona en CPU con int8 y 1477 MB de memoria según su README **[V]**, lo que permite empezar sin GPU a costa de latencia. En el dispositivo, solo tras una prueba: Transformers.js con un modelo pequeño o Moonshine, leyendo antes el LICENSE del modelo en español que se use. Parakeet v3 es la mejor referencia de calidad en español leída **[V]**, pero sus pesos son CC BY 4.0 y exigen atribución.

**Pasarela y datos personales.** Prueba de tres días de LiteLLM frente al plan B de Postgres, como ya dice la nota. Para redactar datos personales se usa Presidio con reglas propias para NIF y teléfono, **sin modelos de spaCy en español**, que son GPL. Hasta que un reconocedor de entidades en español tenga licencia permisiva leída, los nombres no se redactan por modelo sino por seudónimo en el libro, que la nota ya prevé. Los modelos de lenguaje para P2, P3, O1 y P7 corren en vLLM sobre un servidor de la UE, con Mistral-Small-3.2 o Salamandra-7B como candidatos y Ollama para desarrollo. Se elige entre ellos con un banco propio, no por la ficha.

**Evaluación y pruebas de manipulación.** promptfoo y jiwer para medir cada tarea, garak, PyRIT y AgentDojo para inyección, Label Studio para las etiquetas de supervisores e inspectores y cohen_kappa_score de scikit-learn para el acuerdo entre ellos. Cada versión de cada tarea pasa por las pruebas de manipulación antes de activarse, y el conjunto de oro es de un humano.

**Qué decidiría un experto técnico humano antes de empezar.**

1. **Licencias de pesos.** Confirmar con el abogado si CC BY 4.0 en Parakeet y Canary es aceptable, cuál de las dos licencias de Whisper (MIT o Apache 2.0) se cita y qué modelo en español de Moonshine es de uso comercial.
2. **PWA o contenedor nativo.** Determina si en el dispositivo se usa Transformers.js o whisper.cpp, y cuánto pesa la aplicación.
3. **Hospedaje en la UE.** Elegir proveedor y GPU, y fijar el presupuesto. Ningún proyecto leído lo resuelve por sí mismo, y la memoria necesaria de la mayoría de modelos no se leyó **[NV]**.
4. **Modelo de lenguaje.** Elegir con un banco propio entre Mistral-Small, Qwen3, Salamandra y ALIA, porque la calidad en español no se leyó en ninguna ficha.
5. **Redacción de datos personales en español.** Decidir si basta con reglas y seudónimos o si se evalúa un reconocedor de entidades con licencia permisiva.
6. **Umbrales.** Fijar los de nitidez, error de palabras y avisos con datos de piloto. Ninguno de esta nota es una medida de OpskrOn.
7. **Revisión humana.** Nombrar a la persona que revisa seguridad y evaluación, porque los agentes no pueden hacerlo, como dice la nota.

## 11. Límites de verificación

* La API de GitHub y las páginas github.com devolvieron 403. No hay fechas de commit ni de lanzamiento para los proyectos sin paquete, y esas celdas están en **[NV]**.
* Las fechas de PyPI, npm y el proxy de Go son las del último lanzamiento publicado, no las del último commit.
* Firecrawl devolvió créditos agotados y no se usó. La búsqueda web se limitó a sistemas de mantenimiento y de visitantes, y no se buscó de nuevo software de rondas ni de fichaje.
* No se leyó ninguna documentación de los proyectos, de modo que capacidades como los topes de coste de LiteLLM, la separación de hablantes opcional de WhisperX o los complementos de IA de Kong siguen en **[NV]**.
* La calidad en español solo se leyó en texto para Parakeet. Las figuras de Whisper y de Voxtral no se leyeron.
* Las licencias de los pesos que no aparecen aquí, de datos de entrenamiento y de bancos de pruebas (por ejemplo de TimeEval, BIPIA y MTEB) no se leyeron.
* El lenguaje de cada proyecto es **[R]** salvo indicación contraria. El LICENSE de onnxruntime y el LICENSE-APACE de c2pa-rs no se encontraron en la ruta probada.
* Esta nota no es asesoramiento jurídico: cada decisión de licencia necesita revisión de un abogado antes de incorporar nada.
