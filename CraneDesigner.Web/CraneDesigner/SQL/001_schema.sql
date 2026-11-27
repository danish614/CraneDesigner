CREATE TABLE IF NOT EXISTS CraneDesigns (
    Id                            INTEGER PRIMARY KEY AUTOINCREMENT,
    Name                          TEXT    NOT NULL,
    CapacityTons                  INTEGER NOT NULL,
    SpanMillimeters               INTEGER NOT NULL,
    LiftingHeightMillimeters      INTEGER NOT NULL,
    HookApproachLeftMillimeters   INTEGER NOT NULL,
    HookApproachRightMillimeters  INTEGER NOT NULL,
    FemHoistGroup                 TEXT    NOT NULL DEFAULT 'M5',
    Notes                         TEXT    NULL,
    CreatedAtUtc                  TEXT    NOT NULL,
    UpdatedAtUtc                  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS IX_CraneDesigns_Name           ON CraneDesigns (Name);
CREATE INDEX IF NOT EXISTS IX_CraneDesigns_UpdatedAtUtc   ON CraneDesigns (UpdatedAtUtc);

CREATE TABLE IF NOT EXISTS ExceptionLogs (
    Id              INTEGER PRIMARY KEY AUTOINCREMENT,
    MessageText     TEXT    NOT NULL,
    StackTrace      TEXT    NULL,
    Source          TEXT    NULL,
    InnerException  TEXT    NULL,
    RequestPath     TEXT    NULL,
    RequestMethod   TEXT    NULL,
    IpAddress       TEXT    NULL,
    CreatedAtUtc    TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS IX_ExceptionLogs_CreatedAtUtc  ON ExceptionLogs (CreatedAtUtc);

INSERT INTO CraneDesigns (
    Name,
    CapacityTons,
    SpanMillimeters,
    LiftingHeightMillimeters,
    HookApproachLeftMillimeters,
    HookApproachRightMillimeters,
    FemHoistGroup,
    Notes,
    CreatedAtUtc,
    UpdatedAtUtc
) VALUES (
    'Reference 10t x 25m',
    10,
    25000,
    7900,
    920,
    1150,
    'M5',
    'Matches the reference drawing supplied with the assignment brief.',
    '2026-11-25T00:00:00Z',
    '2026-11-25T00:00:00Z'
);
