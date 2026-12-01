<?php
/**
 * Accès à la base de données (PDO, requêtes préparées uniquement).
 */

/** Renvoie la connexion PDO partagée. */
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
        $pdo = new PDO($dsn, DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        // Aligne l'heure MySQL sur celle de PHP (Goma, UTC+2)
        $offset = (new DateTime('now'))->format('P');
        $pdo->exec("SET time_zone = '" . $offset . "'");
    }
    return $pdo;
}

/** Exécute une requête préparée et renvoie le PDOStatement. */
function db_query(string $sql, array $params = []): PDOStatement
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

/** Toutes les lignes. */
function db_all(string $sql, array $params = []): array
{
    return db_query($sql, $params)->fetchAll();
}

/** Une ligne ou null. */
function db_one(string $sql, array $params = []): ?array
{
    $row = db_query($sql, $params)->fetch();
    return $row === false ? null : $row;
}

/** Une seule valeur ou null. */
function db_value(string $sql, array $params = [])
{
    $v = db_query($sql, $params)->fetchColumn();
    return $v === false ? null : $v;
}

/** INSERT / UPDATE / DELETE : renvoie le nombre de lignes touchées. */
function db_exec(string $sql, array $params = []): int
{
    return db_query($sql, $params)->rowCount();
}

/**
 * Prochain numéro annuel (GCT-AAAA-NNNNNN, DEV-AAAA-NNNN).
 * Verrouille la ligne du compteur pour éviter deux numéros identiques.
 */
function next_reference(string $counter, string $prefix, int $digits): string
{
    $year = (int) date('Y');
    $pdo = db();
    $own = !$pdo->inTransaction();
    if ($own) {
        $pdo->beginTransaction();
    }
    try {
        db_exec('INSERT IGNORE INTO counters (name, year, value) VALUES (?, ?, 0)', [$counter, $year]);
        $value = (int) db_value('SELECT value FROM counters WHERE name = ? AND year = ? FOR UPDATE', [$counter, $year]) + 1;
        db_exec('UPDATE counters SET value = ? WHERE name = ? AND year = ?', [$value, $counter, $year]);
        if ($own) {
            $pdo->commit();
        }
    } catch (Throwable $e) {
        if ($own) {
            $pdo->rollBack();
        }
        throw $e;
    }
    return sprintf('%s-%d-%0' . $digits . 'd', $prefix, $year, $value);
}
