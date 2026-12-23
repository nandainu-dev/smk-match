<?php
declare(strict_types=1);

namespace App\Core;

/** Names of the participants in the batches that are live now, for staff who watch the screen. */
final class AdminScreenNameRepository
{
    public const LIMIT = 40;

    public function __construct(private readonly Database $database)
    {
    }

    /** @return list<array{participant_id: int, full_name: string, origin_school: ?string, class_name: ?string, is_completed: bool, is_hidden: bool}> */
    public function recent(int $schoolId): array
    {
        $statement = $this->database->connection()->prepare(
            'SELECT p.id, p.full_name, p.origin_school, p.class_name, p.name_hidden, a.status
             FROM attempts AS a
             INNER JOIN campaign_batches AS cb ON cb.id = a.campaign_batch_id
             INNER JOIN participants AS p ON p.id = a.participant_id
             WHERE p.school_id = :school_id AND cb.status = :batch_status
             ORDER BY COALESCE(a.submitted_at, a.created_at) DESC, a.id DESC
             LIMIT ' . self::LIMIT
        );
        $statement->execute(['school_id' => $schoolId, 'batch_status' => CampaignBatch::STATUS_ACTIVE]);

        return array_map(static fn (array $row): array => [
            'participant_id' => (int) $row['id'],
            'full_name' => (string) $row['full_name'],
            'origin_school' => $row['origin_school'] === null ? null : (string) $row['origin_school'],
            'class_name' => $row['class_name'] === null ? null : (string) $row['class_name'],
            'is_completed' => $row['status'] === Attempt::STATUS_COMPLETED,
            'is_hidden' => (int) $row['name_hidden'] === 1,
        ], $statement->fetchAll());
    }

    /** Returns false when the participant does not belong to the school. */
    public function setHidden(int $schoolId, int $participantId, bool $hidden): bool
    {
        $connection = $this->database->connection();
        $exists = $connection->prepare('SELECT 1 FROM participants WHERE id = :id AND school_id = :school_id');
        $exists->execute(['id' => $participantId, 'school_id' => $schoolId]);
        if ($exists->fetchColumn() === false) {
            return false;
        }

        $connection->prepare(
            'UPDATE participants SET name_hidden = :hidden, updated_at = UTC_TIMESTAMP() WHERE id = :id AND school_id = :school_id'
        )->execute(['hidden' => $hidden ? 1 : 0, 'id' => $participantId, 'school_id' => $schoolId]);

        return true;
    }
}
