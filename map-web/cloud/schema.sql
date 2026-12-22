-- حفظ التقدّم برمز قصير (بلا حساب ولا اسم)
CREATE TABLE IF NOT EXISTS saves (code TEXT PRIMARY KEY, data TEXT NOT NULL, rev INTEGER NOT NULL, updated INTEGER NOT NULL);
-- عدّاد مجهول: رقم عشوائي للجهاز + حدث + اللعبة. لا IP ولا اسم.
CREATE TABLE IF NOT EXISTS hits (t INTEGER NOT NULL, dev TEXT NOT NULL, ev TEXT NOT NULL, id TEXT, n INTEGER, sec INTEGER);
CREATE INDEX IF NOT EXISTS hits_ev ON hits (ev, id);
