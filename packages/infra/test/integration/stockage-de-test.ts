import { CreateBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { GenericContainer, Wait } from "testcontainers";

import type { OptionsStockage } from "../../src/services/stockage-s3.js";
import type { StartedTestContainer } from "testcontainers";

/** Même image que deploy/docker-compose.yml. */
const IMAGE_RUSTFS = "rustfs/rustfs:1.0.7";
const PORT_S3 = 9000;

export interface StockageDeTest {
  readonly options: OptionsStockage;
  arreter(): Promise<void>;
}

/** Un RustFS jetable et son bucket privé. */
export async function demarrerStockage(): Promise<StockageDeTest> {
  const conteneur: StartedTestContainer = await new GenericContainer(IMAGE_RUSTFS)
    .withEnvironment({
      RUSTFS_VOLUMES: "/data",
      RUSTFS_ADDRESS: `0.0.0.0:${String(PORT_S3)}`,
      RUSTFS_ACCESS_KEY: "cle-de-test",
      RUSTFS_SECRET_KEY: "secret-de-test-assez-long",
    })
    .withExposedPorts(PORT_S3)
    .withWaitStrategy(Wait.forHttp("/health", PORT_S3).forStatusCode(200))
    .start();
  const url = `http://${conteneur.getHost()}:${String(conteneur.getMappedPort(PORT_S3))}`;
  const options: OptionsStockage = {
    urlInterne: url,
    urlPublique: url,
    region: "us-east-1",
    bucket: "avant-premiere-test",
    cleAcces: "cle-de-test",
    cleSecrete: "secret-de-test-assez-long",
  };
  const client = new S3Client({
    endpoint: url,
    region: options.region,
    forcePathStyle: true,
    credentials: { accessKeyId: options.cleAcces, secretAccessKey: options.cleSecrete },
  });
  await client.send(new CreateBucketCommand({ Bucket: options.bucket }));
  return {
    options,
    arreter: async () => {
      await conteneur.stop();
    },
  };
}
