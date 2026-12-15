import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  findById: vi.fn(),
  findByIdAndUpdate: vi.fn(),
  findByIdAndDelete: vi.fn(),
  save: vi.fn(),
}));

vi.mock("../src/models/Note.js", () => {
  class MockNote {
    constructor(data) {
      Object.assign(this, data);
    }

    save() {
      return mocks.save(this);
    }

    static find = mocks.find;
    static findById = mocks.findById;
    static findByIdAndUpdate = mocks.findByIdAndUpdate;
    static findByIdAndDelete = mocks.findByIdAndDelete;
  }

  return { default: MockNote };
});

import { createApp } from "../src/app.js";

const allowAll = (req, res, next) => next();
const app = createApp({ rateLimiter: allowAll });

const sampleNote = {
  _id: "507f1f77bcf86cd799439011",
  title: "First note",
  content: "Hello from the test suite",
  createdAt: "2026-12-15T00:00:00.000Z",
  updatedAt: "2026-12-15T00:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("GET /api/notes", () => {
  it("returns all notes newest first", async () => {
    const sort = vi.fn().mockResolvedValue([sampleNote]);
    mocks.find.mockReturnValue({ sort });

    const res = await request(app).get("/api/notes");

    expect(res.status).toBe(200);
    expect(res.body).toEqual([sampleNote]);
    expect(sort).toHaveBeenCalledWith({ createdAt: -1 });
  });

  it("returns 500 when the database query fails", async () => {
    mocks.find.mockReturnValue({
      sort: vi.fn().mockRejectedValue(new Error("db down")),
    });

    const res = await request(app).get("/api/notes");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});

describe("GET /api/notes/:id", () => {
  it("returns a single note", async () => {
    mocks.findById.mockResolvedValue(sampleNote);

    const res = await request(app).get(`/api/notes/${sampleNote._id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(sampleNote);
    expect(mocks.findById).toHaveBeenCalledWith(sampleNote._id);
  });

  it("returns 404 when the note does not exist", async () => {
    mocks.findById.mockResolvedValue(null);

    const res = await request(app).get("/api/notes/missing-id");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Note not found" });
  });

  it("returns 500 on a database error", async () => {
    mocks.findById.mockRejectedValue(new Error("bad id"));

    const res = await request(app).get("/api/notes/not-an-id");

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});

describe("POST /api/notes", () => {
  it("creates a note and returns 201", async () => {
    mocks.save.mockImplementation(async (note) => ({
      _id: sampleNote._id,
      title: note.title,
      content: note.content,
    }));

    const res = await request(app)
      .post("/api/notes")
      .send({ title: "First note", content: "Hello from the test suite" });

    expect(res.status).toBe(201);
    expect(res.body.title).toBe("First note");
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });

  it("returns 500 when saving fails validation", async () => {
    mocks.save.mockRejectedValue(new Error("title is required"));

    const res = await request(app).post("/api/notes").send({ content: "x" });

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});

describe("PUT /api/notes/:id", () => {
  it("updates a note and returns the new version", async () => {
    const updated = { ...sampleNote, title: "Updated title" };
    mocks.findByIdAndUpdate.mockResolvedValue(updated);

    const res = await request(app)
      .put(`/api/notes/${sampleNote._id}`)
      .send({ title: "Updated title", content: sampleNote.content });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(updated);
    expect(mocks.findByIdAndUpdate).toHaveBeenCalledWith(
      sampleNote._id,
      { title: "Updated title", content: sampleNote.content },
      { new: true }
    );
  });

  it("returns 404 when updating a missing note", async () => {
    mocks.findByIdAndUpdate.mockResolvedValue(null);

    const res = await request(app)
      .put("/api/notes/missing-id")
      .send({ title: "t", content: "c" });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Note not found" });
  });
});

describe("DELETE /api/notes/:id", () => {
  it("deletes a note", async () => {
    mocks.findByIdAndDelete.mockResolvedValue(sampleNote);

    const res = await request(app).delete(`/api/notes/${sampleNote._id}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: "Note deleted successfully" });
  });

  it("returns 404 when deleting a missing note", async () => {
    mocks.findByIdAndDelete.mockResolvedValue(null);

    const res = await request(app).delete("/api/notes/missing-id");

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ message: "Note not found" });
  });

  it("returns 500 on a database error", async () => {
    mocks.findByIdAndDelete.mockRejectedValue(new Error("db down"));

    const res = await request(app).delete(`/api/notes/${sampleNote._id}`);

    expect(res.status).toBe(500);
    expect(res.body).toEqual({ message: "Internal server error" });
  });
});
