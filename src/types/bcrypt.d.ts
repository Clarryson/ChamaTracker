declare module 'bcrypt' {
  export function genSalt(rounds?: number, minor?: 'a' | 'b'): Promise<string>;
  export function hash(
    data: string | Buffer,
    saltOrRounds: string | number,
  ): Promise<string>;
  export function compare(
    data: string | Buffer,
    encrypted: string,
  ): Promise<boolean>;
}
