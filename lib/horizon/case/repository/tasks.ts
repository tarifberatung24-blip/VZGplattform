import type { CaseTask } from "../contract"
import { CaseDraftsRepository } from "./drafts"
import { fail, mapTask, ok, type RepoResult, type TaskRow } from "./shared"

export class CaseTasksRepository extends CaseDraftsRepository {
  async createTask(
    caseId: string,
    input: { type: "reminder" | "human_review"; dueAt?: string | null },
  ): Promise<RepoResult<CaseTask>> {
    const owned = await this.getMine(caseId)
    if (owned.error || !owned.data) return fail(owned.error ?? "Case not found")

    const { data, error } = await this.client
      .from("tasks")
      .insert({ owner_id: this.userId, case_id: caseId, type: input.type, due_at: input.dueAt ?? null })
      .select("*")
      .single()
    if (error) return fail(error.message)
    await this.appendAudit(caseId, "task_created", { taskId: data.id, type: input.type })
    return ok(mapTask(data))
  }

  async updateTask(
    taskId: string,
    patch: { status?: CaseTask["status"]; dueAt?: string | null },
  ): Promise<RepoResult<CaseTask>> {
    const payload: Partial<TaskRow> = {}
    if (patch.status !== undefined) payload.status = patch.status
    if (patch.dueAt !== undefined) payload.due_at = patch.dueAt
    if (Object.keys(payload).length === 0) return fail("No supported fields to update")

    const { data, error } = await this.client
      .from("tasks")
      .update(payload)
      .eq("id", taskId)
      .eq("owner_id", this.userId)
      .select("*")
      .maybeSingle()
    if (error) return fail(error.message)
    if (!data) return fail("Task not found")
    return ok(mapTask(data))
  }

  async listTasks(caseId: string): Promise<RepoResult<CaseTask[]>> {
    const { data, error } = await this.client
      .from("tasks")
      .select("*")
      .eq("case_id", caseId)
      .eq("owner_id", this.userId)
      .order("created_at", { ascending: true })
    if (error) return fail(error.message)
    return ok((data ?? []).map(mapTask))
  }
}
