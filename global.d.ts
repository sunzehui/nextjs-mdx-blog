import type { FC, PropsWithChildren } from 'react'

declare global {
  export type NextPageParams<P extends Record<string, string> = Record<string, string>, Props = {}> = PropsWithChildren<
    {
      params: P
    } & Props
  >

  export type Component<P = {}> = FC<ComponentType & P>

  export type ComponentType<P = {}> = {
    className?: string
  } & PropsWithChildren &
    P

}

export { }
