"use client";

// Ejemplos vivos de cada componente de shadcn/ui, de TablaDatos, de los gráficos y de las tarjetas. Cada pieza lleva una línea que dice
// para qué sirve y dónde se usa. Añadir una pieza a la galería es añadir una entrada a esta lista. Datos inventados.
import { useState, type ReactNode } from "react";
import { AlertCircleIcon, BellIcon, InboxIcon, InfoIcon, SearchIcon } from "lucide-react";
import TablaDatos from "../ui/TablaDatos";
import { GraficoAnillo, GraficoAreas, GraficoBarras, GraficoLineas } from "../ui/graficos";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/shadcn/accordion";
import { Alert, AlertDescription, AlertTitle } from "../ui/shadcn/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "../ui/shadcn/alert-dialog";
import { Avatar, AvatarFallback } from "../ui/shadcn/avatar";
import { Badge } from "../ui/shadcn/badge";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "../ui/shadcn/breadcrumb";
import { Button } from "../ui/shadcn/button";
import { ButtonGroup } from "../ui/shadcn/button-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/shadcn/card";
import { Checkbox } from "../ui/shadcn/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/shadcn/collapsible";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "../ui/shadcn/context-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../ui/shadcn/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/shadcn/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../ui/shadcn/empty";
import { Field, FieldDescription, FieldLabel } from "../ui/shadcn/field";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../ui/shadcn/hover-card";
import { Input } from "../ui/shadcn/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "../ui/shadcn/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "../ui/shadcn/item";
import { Kbd } from "../ui/shadcn/kbd";
import { Label } from "../ui/shadcn/label";
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "../ui/shadcn/menubar";
import { NativeSelect, NativeSelectOption } from "../ui/shadcn/native-select";
import { NavigationMenu, NavigationMenuItem, NavigationMenuLink, NavigationMenuList } from "../ui/shadcn/navigation-menu";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "../ui/shadcn/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/shadcn/popover";
import { Progress } from "../ui/shadcn/progress";
import { RadioGroup, RadioGroupItem } from "../ui/shadcn/radio-group";
import { ScrollArea } from "../ui/shadcn/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/shadcn/select";
import { Separator } from "../ui/shadcn/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "../ui/shadcn/sheet";
import { Skeleton } from "../ui/shadcn/skeleton";
import { Slider } from "../ui/shadcn/slider";
import { Spinner } from "../ui/shadcn/spinner";
import { Switch } from "../ui/shadcn/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/shadcn/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/shadcn/tabs";
import { Textarea } from "../ui/shadcn/textarea";
import { Toggle } from "../ui/shadcn/toggle";
import { ToggleGroup, ToggleGroupItem } from "../ui/shadcn/toggle-group";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/shadcn/tooltip";
import { TarjetaWidget } from "../../paneles/Panel";
import { WIDGETS } from "../../paneles/definiciones";
import { DATOS_EJEMPLO } from "../../paneles/ejemplo";
import { datosVacios } from "../../paneles/datos";

export type SeccionGaleria = "Base" | "Formularios" | "Navegación" | "Capas" | "Datos" | "Gráficos" | "Tarjetas y widgets";
export interface Pieza { id: string; nombre: string; seccion: SeccionGaleria; sirve: string; dondeSeUsa: string; ejemplo: ReactNode }

const personas = [
  { id: "1", nombre: "Ana (ejemplo)", sede: "Centro", horas: 38.5, estado: "Activa" },
  { id: "2", nombre: "Luis (ejemplo)", sede: "Centro", horas: 40, estado: "Activa" },
  { id: "3", nombre: "Marta (ejemplo)", sede: "Norte", horas: 22, estado: "Baja" },
  { id: "4", nombre: "Pablo (ejemplo)", sede: "Norte", horas: 31.25, estado: "Activa" },
  { id: "5", nombre: "Sara (ejemplo)", sede: "Centro", horas: 12, estado: "Activa" },
];
const meses = [{ m: "Ene", a: 410, b: 395 }, { m: "Feb", a: 380, b: 402 }, { m: "Mar", a: 420, b: 418 }, { m: "Abr", a: 400, b: 371 }, { m: "May", a: 430, b: 440 }];

function EjemploDialogo() { return (
  <Dialog><DialogTrigger asChild><Button variant="outline">Abrir diálogo</Button></DialogTrigger>
    <DialogContent><DialogHeader><DialogTitle>Título del diálogo</DialogTitle><DialogDescription>Texto que explica qué se pide.</DialogDescription></DialogHeader><DialogFooter><Button>Aceptar</Button></DialogFooter></DialogContent></Dialog>); }
function EjemploAlertDialog() { return (
  <AlertDialog><AlertDialogTrigger asChild><Button variant="destructive">Borrar…</Button></AlertDialogTrigger>
    <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>¿Seguro?</AlertDialogTitle><AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction>Borrar</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>); }
function EjemploSheet() { return (
  <Sheet><SheetTrigger asChild><Button variant="outline">Abrir panel lateral</Button></SheetTrigger>
    <SheetContent><SheetHeader><SheetTitle>Panel lateral</SheetTitle><SheetDescription>Detalle de una fila sin salir de la lista.</SheetDescription></SheetHeader></SheetContent></Sheet>); }
function EjemploSwitch() { const [v, setV] = useState(true); return <div className="flex items-center gap-2"><Switch id="g-sw" checked={v} onCheckedChange={setV} /><Label htmlFor="g-sw">{v ? "Activado" : "Desactivado"}</Label></div>; }
function EjemploSlider() { const [v, setV] = useState([40]); return <div className="flex w-64 flex-col gap-2"><Slider value={v} onValueChange={setV} max={100} step={5} aria-label="Valor" /><span className="text-sm text-muted-foreground">{v[0]} minutos</span></div>; }

export const PIEZAS: Pieza[] = [
  // Base
  { id: "button", nombre: "Button", seccion: "Base", sirve: "Botón de acción, con variantes y tamaños.", dondeSeUsa: "Panel en vivo, TablaDatos y cada pantalla migrada.",
    ejemplo: <div className="flex flex-wrap gap-2"><Button>Principal</Button><Button variant="secondary">Secundario</Button><Button variant="outline">Borde</Button><Button variant="ghost">Fantasma</Button><Button variant="destructive">Peligro</Button><Button variant="link">Enlace</Button><Button size="sm">Pequeño</Button><Button disabled>Desactivado</Button></div> },
  { id: "button-group", nombre: "ButtonGroup", seccion: "Base", sirve: "Agrupa botones relacionados en una sola barra.", dondeSeUsa: "Todavía en ninguna pantalla; pensado para acciones de lote.",
    ejemplo: <ButtonGroup><Button variant="outline">Día</Button><Button variant="outline">Semana</Button><Button variant="outline">Mes</Button></ButtonGroup> },
  { id: "badge", nombre: "Badge", seccion: "Base", sirve: "Etiqueta corta de estado o cantidad.", dondeSeUsa: "Widgets del panel, tablas migradas.",
    ejemplo: <div className="flex flex-wrap gap-2"><Badge>Activa</Badge><Badge variant="secondary">Pendiente</Badge><Badge variant="outline">Borrador</Badge><Badge variant="destructive">Error</Badge></div> },
  { id: "alert", nombre: "Alert", seccion: "Base", sirve: "Mensaje destacado dentro de la página.", dondeSeUsa: "Errores de carga del panel y de las pantallas migradas.",
    ejemplo: <div className="flex flex-col gap-2"><Alert><InfoIcon /><AlertTitle>Información</AlertTitle><AlertDescription>Un aviso neutro para la persona.</AlertDescription></Alert><Alert variant="destructive"><AlertCircleIcon /><AlertTitle>Error</AlertTitle><AlertDescription>No se pudo guardar.</AlertDescription></Alert></div> },
  { id: "card", nombre: "Card", seccion: "Base", sirve: "Tarjeta con cabecera, contenido y pie.", dondeSeUsa: "Todos los widgets del panel.",
    ejemplo: <Card className="max-w-sm"><CardHeader><CardTitle>Título</CardTitle><CardDescription>Descripción corta.</CardDescription></CardHeader><CardContent>Contenido de la tarjeta.</CardContent></Card> },
  { id: "separator", nombre: "Separator", seccion: "Base", sirve: "Línea fina que separa bloques.", dondeSeUsa: "Menús y tarjetas.", ejemplo: <div className="w-64"><p className="text-sm">Arriba</p><Separator className="my-2" /><p className="text-sm">Abajo</p></div> },
  { id: "skeleton", nombre: "Skeleton", seccion: "Base", sirve: "Marcador gris mientras carga algo.", dondeSeUsa: "Widgets y TablaDatos mientras llegan los datos.", ejemplo: <div className="flex items-center gap-3"><Skeleton className="size-10 rounded-full" /><div className="flex flex-col gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-4 w-28" /></div></div> },
  { id: "spinner", nombre: "Spinner", seccion: "Base", sirve: "Indicador de que algo está en marcha.", dondeSeUsa: "Botones que guardan.", ejemplo: <div className="flex items-center gap-2 text-sm"><Spinner /> Guardando…</div> },
  { id: "progress", nombre: "Progress", seccion: "Base", sirve: "Barra de avance o de proporción.", dondeSeUsa: "Widget «Presentes ahora».", ejemplo: <Progress value={62} className="w-64" aria-label="Avance" /> },
  { id: "avatar", nombre: "Avatar", seccion: "Base", sirve: "Círculo con las iniciales de una persona.", dondeSeUsa: "Todavía en ninguna pantalla; para fichas y chat.", ejemplo: <div className="flex gap-2"><Avatar><AvatarFallback>AR</AvatarFallback></Avatar><Avatar><AvatarFallback>LP</AvatarFallback></Avatar></div> },
  { id: "kbd", nombre: "Kbd", seccion: "Base", sirve: "Muestra una tecla o un atajo.", dondeSeUsa: "Menú de la consola (atajos g y una letra).", ejemplo: <div className="flex items-center gap-1 text-sm">Ir al panel: <Kbd>g</Kbd><Kbd>x</Kbd></div> },
  { id: "empty", nombre: "Empty", seccion: "Base", sirve: "Estado vacío con título y explicación.", dondeSeUsa: "Listas sin datos en pantallas migradas.", ejemplo: <Empty className="border"><EmptyHeader><EmptyMedia variant="icon"><InboxIcon /></EmptyMedia><EmptyTitle>Nada que mostrar</EmptyTitle><EmptyDescription>Cuando haya datos aparecerán aquí.</EmptyDescription></EmptyHeader></Empty> },
  { id: "item", nombre: "Item", seccion: "Base", sirve: "Fila de lista con icono, texto y acciones.", dondeSeUsa: "Todavía en ninguna pantalla; para listas de avisos y tareas.", ejemplo: <Item variant="outline" className="max-w-md"><ItemMedia variant="icon"><BellIcon /></ItemMedia><ItemContent><ItemTitle>Aviso del día</ItemTitle><ItemDescription>Texto de apoyo de la fila.</ItemDescription></ItemContent><ItemActions><Button size="sm" variant="outline">Ver</Button></ItemActions></Item> },
  { id: "scroll-area", nombre: "ScrollArea", seccion: "Base", sirve: "Zona con desplazamiento y barra propia.", dondeSeUsa: "Listas largas dentro de tarjetas.", ejemplo: <ScrollArea className="h-24 w-56 rounded-md border p-2 text-sm">{Array.from({ length: 12 }, (_, i) => <div key={i}>Línea {i + 1}</div>)}</ScrollArea> },
  // Formularios
  { id: "input", nombre: "Input y Label", seccion: "Formularios", sirve: "Campo de texto con su etiqueta.", dondeSeUsa: "Búsqueda de TablaDatos.", ejemplo: <div className="flex w-64 flex-col gap-1.5"><Label htmlFor="g-in">Nombre</Label><Input id="g-in" placeholder="Escribe aquí" /></div> },
  { id: "textarea", nombre: "Textarea", seccion: "Formularios", sirve: "Campo de texto de varias líneas.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <Textarea className="max-w-sm" placeholder="Comentario…" aria-label="Comentario" /> },
  { id: "field", nombre: "Field", seccion: "Formularios", sirve: "Agrupa etiqueta, campo y ayuda con la separación correcta.", dondeSeUsa: "Todavía en ninguna pantalla; base de los formularios nuevos.", ejemplo: <Field className="max-w-sm"><FieldLabel htmlFor="g-f">Correo</FieldLabel><Input id="g-f" type="email" placeholder="persona@ejemplo.com" /><FieldDescription>No se comparte con nadie.</FieldDescription></Field> },
  { id: "input-group", nombre: "InputGroup", seccion: "Formularios", sirve: "Campo con icono o texto pegado.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <InputGroup className="max-w-xs"><InputGroupAddon><SearchIcon /></InputGroupAddon><InputGroupInput placeholder="Buscar" aria-label="Buscar" /></InputGroup> },
  { id: "select", nombre: "Select", seccion: "Formularios", sirve: "Lista desplegable accesible.", dondeSeUsa: "Filtros del panel (sede, plantilla) y de TablaDatos.", ejemplo: <Select defaultValue="a"><SelectTrigger className="w-48" aria-label="Opción"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="a">Sede Centro</SelectItem><SelectItem value="b">Sede Norte</SelectItem></SelectContent></Select> },
  { id: "native-select", nombre: "NativeSelect", seccion: "Formularios", sirve: "Lista desplegable del sistema, mejor en móvil con pocas opciones.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <NativeSelect className="w-48" aria-label="Opción"><NativeSelectOption>Uno</NativeSelectOption><NativeSelectOption>Dos</NativeSelectOption></NativeSelect> },
  { id: "checkbox", nombre: "Checkbox", seccion: "Formularios", sirve: "Casilla de marcar.", dondeSeUsa: "Todavía en ninguna pantalla; falta la selección de filas en TablaDatos.", ejemplo: <div className="flex items-center gap-2"><Checkbox id="g-cb" defaultChecked /><Label htmlFor="g-cb">Acepto</Label></div> },
  { id: "radio-group", nombre: "RadioGroup", seccion: "Formularios", sirve: "Elegir una opción entre pocas.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <RadioGroup defaultValue="a"><div className="flex items-center gap-2"><RadioGroupItem value="a" id="g-ra" /><Label htmlFor="g-ra">Semanal</Label></div><div className="flex items-center gap-2"><RadioGroupItem value="b" id="g-rb" /><Label htmlFor="g-rb">Mensual</Label></div></RadioGroup> },
  { id: "switch", nombre: "Switch", seccion: "Formularios", sirve: "Interruptor de activado o desactivado.", dondeSeUsa: "Todavía en ninguna pantalla; para ajustes.", ejemplo: <EjemploSwitch /> },
  { id: "slider", nombre: "Slider", seccion: "Formularios", sirve: "Elegir un valor deslizando.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <EjemploSlider /> },
  { id: "toggle", nombre: "Toggle y ToggleGroup", seccion: "Formularios", sirve: "Botón de dos estados y grupo de opciones exclusivas.", dondeSeUsa: "Filtro de periodo del panel (7 o 30 días).", ejemplo: <div className="flex flex-wrap items-center gap-3"><Toggle variant="outline" aria-label="Negrita">B</Toggle><ToggleGroup type="single" variant="outline" defaultValue="7"><ToggleGroupItem value="7">7 días</ToggleGroupItem><ToggleGroupItem value="30">30 días</ToggleGroupItem></ToggleGroup></div> },
  // Navegación
  { id: "tabs", nombre: "Tabs", seccion: "Navegación", sirve: "Cambia entre vistas de un mismo contenido.", dondeSeUsa: "Widget de horas (7 y 30 días).", ejemplo: <Tabs defaultValue="a" className="max-w-sm"><TabsList><TabsTrigger value="a">Resumen</TabsTrigger><TabsTrigger value="b">Detalle</TabsTrigger></TabsList><TabsContent value="a" className="text-sm">Vista de resumen.</TabsContent><TabsContent value="b" className="text-sm">Vista de detalle.</TabsContent></Tabs> },
  { id: "breadcrumb", nombre: "Breadcrumb", seccion: "Navegación", sirve: "Migas de pan: dónde estás.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <Breadcrumb><BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="#">Consola</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage>Galería</BreadcrumbPage></BreadcrumbItem></BreadcrumbList></Breadcrumb> },
  { id: "pagination", nombre: "Pagination", seccion: "Navegación", sirve: "Páginas numeradas.", dondeSeUsa: "TablaDatos usa botones más sencillos; esta sirve para listados largos del servidor.", ejemplo: <Pagination><PaginationContent><PaginationItem><PaginationPrevious href="#" /></PaginationItem><PaginationItem><PaginationLink href="#" isActive>1</PaginationLink></PaginationItem><PaginationItem><PaginationLink href="#">2</PaginationLink></PaginationItem><PaginationItem><PaginationNext href="#" /></PaginationItem></PaginationContent></Pagination> },
  { id: "navigation-menu", nombre: "NavigationMenu", seccion: "Navegación", sirve: "Barra de enlaces con submenús.", dondeSeUsa: "Todavía en ninguna pantalla; el menú de la consola es propio (MenuConsola).", ejemplo: <NavigationMenu><NavigationMenuList><NavigationMenuItem><NavigationMenuLink href="#">Panel</NavigationMenuLink></NavigationMenuItem><NavigationMenuItem><NavigationMenuLink href="#">Personas</NavigationMenuLink></NavigationMenuItem></NavigationMenuList></NavigationMenu> },
  { id: "menubar", nombre: "Menubar", seccion: "Navegación", sirve: "Barra de menús tipo aplicación de escritorio.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <Menubar><MenubarMenu><MenubarTrigger>Archivo</MenubarTrigger><MenubarContent><MenubarItem>Exportar</MenubarItem></MenubarContent></MenubarMenu></Menubar> },
  { id: "accordion", nombre: "Accordion", seccion: "Navegación", sirve: "Secciones que se despliegan, una a la vez.", dondeSeUsa: "Todavía en ninguna pantalla; para preguntas frecuentes y ayuda.", ejemplo: <Accordion type="single" collapsible className="max-w-md"><AccordionItem value="a"><AccordionTrigger>¿Qué es esto?</AccordionTrigger><AccordionContent>Una respuesta corta.</AccordionContent></AccordionItem><AccordionItem value="b"><AccordionTrigger>¿Y esto otro?</AccordionTrigger><AccordionContent>Otra respuesta.</AccordionContent></AccordionItem></Accordion> },
  { id: "collapsible", nombre: "Collapsible", seccion: "Navegación", sirve: "Un bloque que se pliega y despliega.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <Collapsible className="max-w-sm"><CollapsibleTrigger asChild><Button variant="outline" size="sm">Mostrar más</Button></CollapsibleTrigger><CollapsibleContent className="pt-2 text-sm">Contenido oculto hasta pulsar.</CollapsibleContent></Collapsible> },
  // Capas
  { id: "dialog", nombre: "Dialog", seccion: "Capas", sirve: "Ventana modal para pedir o confirmar algo.", dondeSeUsa: "Todavía en ninguna pantalla; las antiguas usan Dialogo.tsx.", ejemplo: <EjemploDialogo /> },
  { id: "alert-dialog", nombre: "AlertDialog", seccion: "Capas", sirve: "Confirmación de una acción que no se deshace.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <EjemploAlertDialog /> },
  { id: "sheet", nombre: "Sheet", seccion: "Capas", sirve: "Panel que entra por el lateral.", dondeSeUsa: "Todavía en ninguna pantalla; para el detalle de una fila.", ejemplo: <EjemploSheet /> },
  { id: "popover", nombre: "Popover", seccion: "Capas", sirve: "Globo con contenido junto a un botón.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <Popover><PopoverTrigger asChild><Button variant="outline">Abrir globo</Button></PopoverTrigger><PopoverContent className="text-sm">Contenido del globo.</PopoverContent></Popover> },
  { id: "hover-card", nombre: "HoverCard", seccion: "Capas", sirve: "Vista previa al pasar el ratón.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <HoverCard><HoverCardTrigger asChild><Button variant="link">Pasa el ratón</Button></HoverCardTrigger><HoverCardContent className="text-sm">Vista previa de una ficha.</HoverCardContent></HoverCard> },
  { id: "tooltip", nombre: "Tooltip", seccion: "Capas", sirve: "Texto breve al enfocar o pasar sobre un icono.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <TooltipProvider><Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" aria-label="Ayuda"><InfoIcon /></Button></TooltipTrigger><TooltipContent>Explica el botón</TooltipContent></Tooltip></TooltipProvider> },
  { id: "dropdown-menu", nombre: "DropdownMenu", seccion: "Capas", sirve: "Menú de acciones que se abre desde un botón.", dondeSeUsa: "Columnas y Exportar de TablaDatos.", ejemplo: <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline">Acciones</Button></DropdownMenuTrigger><DropdownMenuContent><DropdownMenuLabel>Fila</DropdownMenuLabel><DropdownMenuSeparator /><DropdownMenuItem>Editar</DropdownMenuItem><DropdownMenuItem>Duplicar</DropdownMenuItem></DropdownMenuContent></DropdownMenu> },
  { id: "context-menu", nombre: "ContextMenu", seccion: "Capas", sirve: "Menú de clic derecho.", dondeSeUsa: "Todavía en ninguna pantalla.", ejemplo: <ContextMenu><ContextMenuTrigger className="flex h-16 w-56 items-center justify-center rounded-md border border-dashed text-sm">Clic derecho aquí</ContextMenuTrigger><ContextMenuContent><ContextMenuItem>Copiar</ContextMenuItem></ContextMenuContent></ContextMenu> },
  // Datos
  { id: "table", nombre: "Table", seccion: "Datos", sirve: "Tabla básica y accesible, sin lógica.", dondeSeUsa: "Base de TablaDatos.", ejemplo: <div className="max-w-md rounded-lg border"><Table><TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>Sede</TableHead></TableRow></TableHeader><TableBody>{personas.slice(0, 3).map((p) => <TableRow key={p.id}><TableCell>{p.nombre}</TableCell><TableCell>{p.sede}</TableCell></TableRow>)}</TableBody></Table></div> },
  { id: "tabla-datos", nombre: "TablaDatos", seccion: "Datos", sirve: "Tabla con orden, búsqueda sin tildes, paginación, columnas visibles y exportación a CSV y Excel.", dondeSeUsa: "Lista de trabajadores, incidencias del día y horas netas (pantallas migradas).",
    ejemplo: <TablaDatos<(typeof personas)[number]> etiqueta="Personas de ejemplo" nombreArchivo="personas-ejemplo" tamanoPagina={3} opcionesPagina={[3, 10]} idFila={(f) => f.id}
      columnas={[{ accessorKey: "nombre", header: "Nombre" }, { accessorKey: "sede", header: "Sede" }, { accessorKey: "horas", header: "Horas", meta: { numerica: true } }, { accessorKey: "estado", header: "Estado", cell: (c: { getValue: () => unknown }) => <Badge variant={c.getValue() === "Activa" ? "secondary" : "outline"}>{String(c.getValue())}</Badge> }]} datos={personas} testId="tabla-ejemplo" /> },
  // Gráficos
  { id: "grafico-barras", nombre: "GraficoBarras", seccion: "Gráficos", sirve: "Compara cantidades por categoría o por día.", dondeSeUsa: "Widget de horas planificadas y trabajadas.", ejemplo: <GraficoBarras datos={meses} claveX="m" series={[{ clave: "a", etiqueta: "Planificadas" }, { clave: "b", etiqueta: "Trabajadas" }]} descripcion="Horas por mes, ejemplo" altura={200} /> },
  { id: "grafico-lineas", nombre: "GraficoLineas", seccion: "Gráficos", sirve: "Evolución de un valor en el tiempo.", dondeSeUsa: "Todavía en ningún widget; para absentismo y costes.", ejemplo: <GraficoLineas datos={meses} claveX="m" series={[{ clave: "a", etiqueta: "Serie A" }, { clave: "b", etiqueta: "Serie B" }]} descripcion="Evolución mensual, ejemplo" altura={200} /> },
  { id: "grafico-areas", nombre: "GraficoAreas", seccion: "Gráficos", sirve: "Evolución con el volumen sombreado, útil para acumulados.", dondeSeUsa: "Todavía en ningún widget.", ejemplo: <GraficoAreas datos={meses} claveX="m" series={[{ clave: "a", etiqueta: "Serie A" }]} descripcion="Acumulado mensual, ejemplo" altura={200} /> },
  { id: "grafico-anillo", nombre: "GraficoAnillo", seccion: "Gráficos", sirve: "Reparto de un total en partes, con un número al centro.", dondeSeUsa: "Widget de cumplimiento de pausas.", ejemplo: <GraficoAnillo porciones={[{ clave: "a", etiqueta: "Cumplen", valor: 18 }, { clave: "b", etiqueta: "No cumplen", valor: 3, color: "var(--chart-4)" }]} centro={{ valor: "86 %", texto: "cumplen" }} descripcion="Cumplimiento, ejemplo" altura={190} /> },
  // Tarjetas y widgets
  ...WIDGETS.map((w): Pieza => ({
    id: `widget-${w.id}`, nombre: `Widget: ${w.nombre}`, seccion: "Tarjetas y widgets", sirve: w.descripcion,
    dondeSeUsa: `Panel en vivo (${w.roles.join(", ")}). Módulo: ${w.modulo ?? "ninguno, está en todos los planes"}. Lee: ${w.usa.join(", ")}.`,
    ejemplo: <div className="max-w-xl"><Badge variant="outline" className="mb-2">Ejemplo: datos inventados</Badge><TarjetaWidget def={w} estado={{ tipo: "activo" }} datos={w.id === "mis_turnos" ? { ...datosVacios(), turnos: [] } : DATOS_EJEMPLO} errores={{}} cargando={false} sedes={[]} esAdmin={false} rol="admin_tenant" /></div>,
  })),
];
