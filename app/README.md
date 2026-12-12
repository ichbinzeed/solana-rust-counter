# Contador en Devnet

El programa usa una PDA con las semillas `counter` y la clave pública de la
wallet. Cada wallet puede tener un contador PDA activo; después de cerrarlo,
puede volver a crearlo. Conectar la wallet muestra su dirección automáticamente.

Las cuentas creadas antes de este cambio siguen existiendo y se pueden consultar,
modificar o cerrar pegando su dirección. No cuentan para el límite de PDA. El
front muestra la última dirección guardada si es distinta de la PDA.

Antes de firmar, el front simula la transacción con `sigVerify: false` y muestra
los errores. La PDA no necesita una firma adicional. Phantom hace su propia
simulación, por lo que su aviso puede aparecer aun si la simulación RPC funciona.

Para compilar y probar desde la raíz del proyecto:

```sh
cargo build-sbf --arch v0 --tools-version v1.57 --manifest-path programs/counter/Cargo.toml --sbf-out-dir target/test-deploy
cargo test -p counter --test test_initialize
cargo build-sbf --arch v3 --tools-version v1.57 --manifest-path programs/counter/Cargo.toml
readelf -h target/deploy/counter.so | grep Flags
cd app
npm install
npm test
npm run build
npm run dev
```

La prueba usa un binario v0 separado porque la versión actual de LiteSVM no
carga el binario v3. El archivo para desplegar es el de `target/deploy` y
debe mostrar `Flags: 0x3`. No uses `anchor build` sin comprobar el resultado:
la versión de Anchor configurada en este proyecto puede generar SBPF v0.

El nuevo front necesita que el programa actualizado esté desplegado en Devnet.
Una vez revisados y compilados los cambios, la autoridad del programa puede
actualizarlo desde la raíz del proyecto. En este equipo se usa la CLI 4.3.0,
porque la versión 3.1.10 del enlace `active_release` no puede verificar el
binario SBPF v3:

```sh
~/.local/share/solana/install/releases/4.3.0/solana-release/bin/solana program deploy -u devnet --keypair ~/.config/solana/id.json --program-id 86bxGLTbxkWvtMkt7JUBhf79APLxvMz4sWStSq2vqweV target/deploy/counter.so
```

El despliegue puede requerir SOL de Devnet para comisiones y para ampliar la
cuenta del programa. Nunca compartas una frase de recuperación de un buffer.
