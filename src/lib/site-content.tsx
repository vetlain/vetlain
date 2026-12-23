/**
 * Proveedor del contenido suelto del sitio (contacto, redes).
 * Carga /api/content una vez y lo entrega a toda la app. Mientras carga —o si
 * la API falla— usa valores por defecto (los actuales), así el sitio nunca se
 * rompe por falta de datos.
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { getBootstrapContent } from './bootstrap'
import { buildHomeContent } from './home-content'
import type { HomeContent } from './home-content'

type ContentMap = Record<string, unknown>

const DEFAULTS: ContentMap = {
  'contact.phone': '+56 9 6830 2857',
  'contact.phone_fijo': '+56 2 2815 3975',
  'contact.whatsapp': '56932251245',
  'contact.email': 'vetlain@vetlain.cl',
  'contact.address': 'Juana Canales 987, Talagante',
  'contact.hours': 'Lun a Vie · 09:00 – 18:00',
  'social.facebook': '',
  'social.instagram': '',
  'social.linkedin': '',
  'social.youtube': '',
}

const ContentCtx = createContext<ContentMap>(DEFAULTS)

export function SiteContentProvider({
  children,
  initial,
}: {
  children: ReactNode
  /** Usado solo por el script de prerender: datos ya cargados, sin fetch. */
  initial?: ContentMap
}) {
  // Estado de partida: lo que pase el prerender, o lo que ese mismo prerender
  // dejó incrustado en el HTML. Sin esto el cliente arrancaba en DEFAULTS y
  // pisaba durante un instante el contenido real que ya estaba en pantalla.
  const [map, setMap] = useState<ContentMap>(() => {
    const preloaded = initial ?? getBootstrapContent()
    return preloaded ? { ...DEFAULTS, ...preloaded } : DEFAULTS
  })

  useEffect(() => {
    if (initial) return // ya vino precargado (prerender): no repetir la carga.
    let alive = true
    fetch('/api/content')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ContentMap | null) => {
        if (!alive || !data) return
        // Combina: los valores de la API pisan los defaults; los vacíos no.
        const merged = { ...DEFAULTS }
        for (const [k, v] of Object.entries(data)) {
          if (v !== null && v !== undefined && v !== '') merged[k] = v
        }
        setMap(merged)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `initial` es fijo (solo lo pasa el prerender, una vez).
  }, [])

  return <ContentCtx.Provider value={map}>{children}</ContentCtx.Provider>
}

/**
 * Mapa crudo clave→valor de site_content. Lo usan los bloques que guardan
 * objetos (la portada, en src/lib/home-content.ts) y no simples strings.
 */
export function useContentMap(): ContentMap {
  return useContext(ContentCtx)
}

/** Contenido editable de la portada, con los valores por defecto ya aplicados. */
export function useHomeContent(): HomeContent {
  const map = useContext(ContentCtx)
  return useMemo(() => buildHomeContent(map), [map])
}

/**
 * Deja el WhatsApp del panel como lo exige wa.me: solo dígitos y con código de
 * país. Acepta "+56 9 3225 1245", "56932251245" o "932251245".
 */
function waNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  return digits.length === 9 && digits.startsWith('9') ? `56${digits}` : digits
}

/** Acceso al contenido del sitio con helpers de contacto ya derivados. */
export function useSiteContent() {
  const map = useContext(ContentCtx)
  return useMemo(() => {
    const str = (k: string) => (typeof map[k] === 'string' ? (map[k] as string) : '')
    const phone = str('contact.phone')
    const whatsapp = waNumber(str('contact.whatsapp')) || waNumber(DEFAULTS['contact.whatsapp'] as string)
    const socials = (['facebook', 'instagram', 'linkedin', 'youtube'] as const)
      .map((name) => ({ name, href: str(`social.${name}`) }))
      .filter((s) => s.href)
    return {
      phone,
      phoneFijo: str('contact.phone_fijo'),
      whatsapp,
      email: str('contact.email'),
      address: str('contact.address'),
      hours: str('contact.hours'),
      whatsappUrl: `https://wa.me/${whatsapp}`,
      telUrl: phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : 'tel:+56968302857',
      socials,
    }
  }, [map])
}
