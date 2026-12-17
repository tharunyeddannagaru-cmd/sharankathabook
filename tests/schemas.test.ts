import assert from "node:assert/strict";
import test from "node:test";
import {
  createAssignmentsBatchSchema,
  editPendingAssignmentSchema,
  moveQueueItemSchema,
  toggleWorkerQueuePauseSchema,
} from "@/lib/admin/assignments-schema";
import {
  combinationBaseSchema,
  updateCombinationSchema,
} from "@/lib/admin/combinations-schema";
import { designBaseSchema } from "@/lib/admin/designs-schema";
import {
  createWorkerSchema,
  resetWorkerPasswordSchema,
  updateWorkerSchema,
} from "@/lib/admin/workers-schema";
import {
  completeAssignmentSchema,
  startAssignmentSchema,
} from "@/lib/engine/autoAssign";

const VALID_UUID_1 = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";
const VALID_UUID_3 = "33333333-3333-4333-8333-333333333333";

test("Worker schemas accept valid Worker 01–11 payloads and reject invalid phone/password", () => {
  for (let i = 1; i <= 11; i++) {
    const code = `W-${String(i).padStart(2, "0")}`;
    const loom = `Loom ${String(i).padStart(2, "0")}`;
    const res = createWorkerSchema.safeParse({
      workerCode: code,
      loomNumber: loom,
      fullName: `Worker ${i}`,
      username: `worker${String(i).padStart(2, "0")}`,
      phoneE164: `+9198765432${String(i).padStart(2, "0")}`,
      whatsappOptIn: true,
      password: "StrongPassword123",
    });
    assert.equal(res.success, true, `Expected ${code} to pass`);
  }

  const badPhone = createWorkerSchema.safeParse({
    workerCode: "W-01",
    loomNumber: "Loom 01",
    fullName: "Worker 1",
    username: "worker01",
    phoneE164: "9876543210",
    whatsappOptIn: true,
    password: "StrongPassword123",
  });
  assert.equal(badPhone.success, false);

  const shortPwd = resetWorkerPasswordSchema.safeParse({
    workerId: VALID_UUID_1,
    newPassword: "123",
  });
  assert.equal(shortPwd.success, false);

  const validUpdate = updateWorkerSchema.safeParse({
    workerId: VALID_UUID_1,
    fullName: "Updated Worker Name",
    loomNumber: "Loom 01",
    phoneE164: "+919876543210",
    whatsappOptIn: false,
  });
  assert.equal(validUpdate.success, true);
});

test("Colour combination schema validates 6-digit HEX codes and normalizes uppercase", () => {
  const valid = combinationBaseSchema.safeParse({
    combinationCode: "comb-001",
    name: "Maroon & Antique Gold",
    bodyColourName: "Deep Royal Maroon",
    bodyColourHex: "#6b0f1a",
    borderColourName: "Antique Gold",
    borderColourHex: "#c69749",
    palluColourName: "Maroon and Gold",
    palluColourHex: "#4a0810",
    additionalThreads: [
      { name: "Champagne Zari", hex: "#e8d5a7", notes: "Border motif" },
    ],
    weavingInstructions: "Use 2-ply tested zari on border.",
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.combinationCode, "COMB-001");
    assert.equal(valid.data.bodyColourHex, "#6B0F1A");
    assert.equal(valid.data.additionalThreads[0].hex, "#E8D5A7");
  }

  const badHex = updateCombinationSchema.safeParse({
    id: VALID_UUID_1,
    combinationCode: "COMB-002",
    name: "Bad Hex",
    bodyColourName: "Maroon",
    bodyColourHex: "maroon",
    borderColourName: "Gold",
    borderColourHex: "#C69749",
    palluColourName: "Gold",
    palluColourHex: "#4A0810",
    weavingInstructions: "Test",
  });
  assert.equal(badHex.success, false);
});

test("Saree design and assignment queue schemas enforce required fields and bounds", () => {
  const validDesign = designBaseSchema.safeParse({
    designCode: "dsn-001",
    sareeName: "Royal Temple Border",
    defaultCombinationId: VALID_UUID_1,
    borderDesign: "Temple 4 inch",
    palluDesign: "Peacock Zari",
    weavingInstructions: "Standard 60-pick border weave.",
    isActive: true,
  });
  assert.equal(validDesign.success, true);

  const validBatch = createAssignmentsBatchSchema.safeParse({
    workerId: VALID_UUID_1,
    entries: [
      {
        assignmentCode: "pl-001",
        designId: VALID_UUID_2,
        combinationId: VALID_UUID_3,
        weavingInstructions: "First saree in queue",
      },
      {
        assignmentCode: "pl-002",
        designId: VALID_UUID_2,
        combinationId: VALID_UUID_3,
        weavingInstructions: "Second saree in queue",
      },
    ],
  });
  assert.equal(validBatch.success, true);

  const editPending = editPendingAssignmentSchema.safeParse({
    assignmentId: VALID_UUID_1,
    designId: VALID_UUID_2,
    combinationId: VALID_UUID_3,
    weavingInstructions: "Updated instructions",
  });
  assert.equal(editPending.success, true);

  const moveValid = moveQueueItemSchema.safeParse({
    workerId: VALID_UUID_1,
    assignmentId: VALID_UUID_2,
    direction: "up",
  });
  assert.equal(moveValid.success, true);

  const pauseValid = toggleWorkerQueuePauseSchema.safeParse({
    workerId: VALID_UUID_1,
    isQueuePaused: true,
  });
  assert.equal(pauseValid.success, true);
});

test("Auto-assignment engine schemas require photoId and idempotencyKey", () => {
  const startOk = startAssignmentSchema.safeParse({
    assignmentId: VALID_UUID_1,
  });
  assert.equal(startOk.success, true);

  const completeMissingPhoto = completeAssignmentSchema.safeParse({
    assignmentId: VALID_UUID_1,
    idempotencyKey: "12345678-idem-key",
  });
  assert.equal(completeMissingPhoto.success, false);

  const completeMissingIdem = completeAssignmentSchema.safeParse({
    assignmentId: VALID_UUID_1,
    photoId: VALID_UUID_2,
    idempotencyKey: "short",
  });
  assert.equal(completeMissingIdem.success, false);

  const completeOk = completeAssignmentSchema.safeParse({
    assignmentId: VALID_UUID_1,
    photoId: VALID_UUID_2,
    idempotencyKey: "11111111-2222-4333-8444-555555555555",
  });
  assert.equal(completeOk.success, true);
});
