export const validate = (schema, where = "body") => (req, res, next) => {
    try {
        const data = req[where];
        const parsed = schema.parse(data);

        // overwrite with parsed data (cleaned)
        req[where] = parsed;
        next();
    } catch (err) {
        res.status(400);
        next(new Error(err.errors?.[0]?.message || "Validation error"));
    }
};