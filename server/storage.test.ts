import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sendMock, getSignedUrlMock } = vi.hoisted(() => ({
  sendMock: vi.fn(),
  getSignedUrlMock: vi.fn(),
}));

vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class {
    send = sendMock;
  },
  PutObjectCommand: class {
    constructor(public input: unknown) {}
  },
  GetObjectCommand: class {
    constructor(public input: unknown) {}
  },
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: getSignedUrlMock,
}));

import { storageGet, storagePut } from "./storage";

const originalEnv = { ...process.env };

describe("External S3 storage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STORAGE_PROVIDER = "s3";
    process.env.S3_BUCKET = "sportv-files";
    process.env.S3_REGION = "us-east-1";
    process.env.AWS_ACCESS_KEY_ID = "test-key";
    process.env.AWS_SECRET_ACCESS_KEY = "test-secret";
    delete process.env.S3_ENDPOINT;
    delete process.env.S3_PUBLIC_BASE_URL;
    getSignedUrlMock.mockResolvedValue("https://signed.example.test/file.xlsx");
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("uploads an export and returns a signed URL when the bucket is private", async () => {
    const result = await storagePut(
      "exports/arquivo.xlsx",
      Buffer.from("conteudo"),
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(getSignedUrlMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      key: "exports/arquivo.xlsx",
      url: "https://signed.example.test/file.xlsx",
    });
  });

  it("returns a public URL when S3_PUBLIC_BASE_URL is configured", async () => {
    process.env.S3_PUBLIC_BASE_URL = "https://cdn.example.test/arquivos/";

    const result = await storageGet("photos/João Silva.png");

    expect(sendMock).not.toHaveBeenCalled();
    expect(getSignedUrlMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      key: "photos/João Silva.png",
      url: "https://cdn.example.test/arquivos/photos/Jo%C3%A3o%20Silva.png",
    });
  });
});
