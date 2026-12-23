/**
 * Imagen de tarjeta que nunca recorta una foto vertical.
 *
 * Las horizontales llenan el marco (object-cover), como siempre. Si la foto es
 * vertical —más alta que ancha— se muestra completa (object-contain), más
 * pequeña y centrada, sobre un fondo difuminado hecho con la misma foto para
 * que el marco no quede con franjas vacías.
 *
 * La orientación se lee del archivo al cargar; si ya venía cargada desde la
 * caché (o del HTML prerenderizado) se revisa al montar.
 */
import { useEffect, useRef, useState } from 'react'

export function CardImage({
  src,
  className = '',
  imgClassName = '',
}: {
  src: string
  /** Tamaño del marco (alto/aspecto, ancho, bordes…). */
  className?: string
  /** Clases extra para la imagen principal (p. ej. un efecto hover). */
  imgClassName?: string
}) {
  const ref = useRef<HTMLImageElement>(null)
  const [vertical, setVertical] = useState(false)

  const check = (img: HTMLImageElement) => {
    if (img.naturalWidth && img.naturalHeight) setVertical(img.naturalHeight > img.naturalWidth)
  }

  useEffect(() => {
    if (ref.current?.complete) check(ref.current)
  }, [src])

  return (
    <div className={`relative overflow-hidden bg-neutral-100 ${className}`}>
      {vertical && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl"
        />
      )}
      <img
        ref={ref}
        src={src}
        alt=""
        loading="lazy"
        onLoad={(e) => check(e.currentTarget)}
        className={`relative h-full w-full ${vertical ? 'object-contain' : 'object-cover'} ${imgClassName}`}
      />
    </div>
  )
}
