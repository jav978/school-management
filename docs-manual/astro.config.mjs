import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  base: '/manual',
  integrations: [
    starlight({
      title: 'NexusAcademix · Manual v2.2',
      description: 'Manual de usuario parametrizado por rol y caso de uso para NexusAcademix.',
      defaultLocale: 'root',
      locales: {
        root: {
          label: 'Español',
          lang: 'es',
        },
      },
      logo: {
        src: './src/assets/nexusacademix-mark.png',
        alt: 'NexusAcademix',
      },
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/jav978/school-management' },
      ],
      customCss: ['./src/styles/custom.css'],
      sidebar: [
        {
          label: 'Inicio',
          items: [
            { label: 'Bienvenida y Roles', slug: 'index' },
            { label: 'Acceso y Seguridad', slug: 'general/acceso' },
          ],
        },
        {
          label: 'Estudiante',
          items: [
            { label: 'Panel del Estudiante', slug: 'estudiante/inicio' },
            { label: 'Tareas y Confirmaciones', slug: 'estudiante/tareas' },
            { label: 'Horario y Acto Cívico', slug: 'estudiante/horarios' },
          ],
        },
        {
          label: 'Representante',
          items: [
            { label: 'Panel y Cambio de Representado', slug: 'representante/inicio' },
            { label: 'Horarios, Cumpleaños y Boletas', slug: 'representante/seguimiento' },
            { label: 'Alertas y Tareas de Hijos', slug: 'representante/tareas-alertas' },
          ],
        },
        {
          label: 'Docente',
          items: [
            { label: 'Panel y Solicitud de Carga', slug: 'docente/inicio' },
            { label: 'Notas y Carga Masiva Excel', slug: 'docente/notas' },
            { label: 'Tareas, Rúbricas y Lecturas', slug: 'docente/tareas' },
          ],
        },
        {
          label: 'Control de Estudios',
          items: [
            { label: 'Visto Bueno de Tareas', slug: 'control-estudio/visto-bueno' },
            { label: 'Aprobación Docente y Calendario', slug: 'control-estudio/gestion' },
          ],
        },
        {
          label: 'Administrador',
          items: [
            { label: 'Visión Global de Módulos', slug: 'administrador/inicio' },
            { label: 'Configuración, BCV y 2FA', slug: 'administrador/configuracion' },
            { label: 'Finanzas y Respaldos', slug: 'administrador/finanzas-respaldos' },
          ],
        },
      ],
    }),
  ],
});
