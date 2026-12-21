type Package = {
  productName?: string
  dependencies: Record<string, string>
  devDependencies?: Record<string, string>
}

declare namespace NodeJS {
  interface Process extends EventEmitter {
    on(event: 'unhandledRejection', listener: (error: Error) => void): this
  }
}
