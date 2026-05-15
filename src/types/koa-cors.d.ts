declare module 'koa-cors' {
  import { Middleware } from 'koa';
  
  interface Options {
    origin?: string | string[] | ((ctx: any) => string);
    methods?: string | string[];
    allowedHeaders?: string | string[];
    exposedHeaders?: string | string[];
    credentials?: boolean;
    maxAge?: number;
  }
  
  function cors(options?: Options): Middleware;
  export = cors;
}
