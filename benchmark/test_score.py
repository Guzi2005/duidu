import unittest

from score import distance, iou, measure

BOX = [0, 0, 2, 2]
HALF_BOX = [0, 0, 1, 2]
ABOVE_HALF_BOX = [0, 0, 3, 2]


class DistanceTests(unittest.TestCase):
    def test_unit_edit_cost_and_penalty(self):
        self.assertEqual(distance("kitten", "sitting", 1), 3)
        self.assertEqual(distance("ab", "ba", 2), 2)
        self.assertEqual(distance("abc", "abc", 1), 0)
        self.assertEqual(distance("", "abc", 1), 3)


class IouTests(unittest.TestCase):
    def test_half_exact_and_above(self):
        self.assertEqual(iou(BOX, HALF_BOX), 0.5)
        self.assertEqual(iou(BOX, BOX), 1.0)
        self.assertGreater(iou(BOX, ABOVE_HALF_BOX), 0.5)


class MeasureTests(unittest.TestCase):
    def test_box_threshold_is_strictly_greater_than_half(self):
        reference = [("line", BOX)]
        self.assertEqual(measure(reference, [("line", HALF_BOX)])[5], 0)
        self.assertEqual(measure(reference, [("line", ABOVE_HALF_BOX)])[5], 1)

    def test_duplicate_predictions_earn_one_line_match(self):
        self.assertEqual(
            measure([("a", BOX)], [("a", BOX), ("a", BOX)]),
            (1, 1, 1, 2, 2, 1),
        )

    def test_reversed_reading_order_loses_line_match(self):
        box_a, box_b = [0, 0, 1, 1], [2, 0, 3, 1]
        reference = [("A", box_a), ("B", box_b)]
        reversed_result = measure(reference, [("B", box_b), ("A", box_a)])
        ordered_result = measure(reference, [("A", box_a), ("B", box_b)])
        self.assertEqual(reversed_result, (2, 2, 2, 2, 2, 2))
        self.assertEqual(ordered_result[4], 4)

    def test_whitespace_is_ignored(self):
        self.assertEqual(
            measure([(" a b ", BOX), ("   ", [5, 5, 6, 6])], [("ab", BOX)]),
            (2, 0, 1, 1, 2, 1),
        )

    def test_punctuation_is_retained(self):
        self.assertEqual(
            measure([("a-b.", BOX)], [("ab", BOX)]),
            (4, 2, 1, 1, 0, 1),
        )

    def test_no_boxes_disables_box_score(self):
        self.assertEqual(
            measure([("a", BOX)], [("a", None)]),
            (1, 0, 1, 1, 2, None),
        )

    def test_empty_output(self):
        self.assertEqual(measure([("a", BOX)], []), (1, 1, 1, 0, 0, 0))


if __name__ == "__main__":
    unittest.main()
