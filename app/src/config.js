export const CLUSTER = "devnet";
export const CHAIN = `solana:${CLUSTER}`;
export const RPC_URL = "https://api.devnet.solana.com";

export const PROGRAM_ID = "86bxGLTbxkWvtMkt7JUBhf79APLxvMz4sWStSq2vqweV";
export const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

// Discriminadores de las instrucciones (copiados de target/idl/counter.json)
export const DISCRIMINATORS = {
  initialize: [175, 175, 109, 31, 13, 152, 155, 237],
  increment: [11, 18, 104, 9, 104, 174, 59, 33],
  decrement: [106, 227, 168, 59, 248, 27, 150, 101],
  close: [98, 165, 201, 177, 108, 65, 206, 96],
};
