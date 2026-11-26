from app.modules.voice.grounding import validate, words_to_digits
from app.modules.voice.providers import Context, RulesExtractor
from app.modules.voice.schemas import Extraction, Grounded, WorkItem

CTX = Context(
    part_names=[("Engine oil", ["oil", "engine oil"]), ("Brake shoe", ["brake shoe", "brake pad", "brake pads"])],
    model_names=[("Royal Enfield Classic 350", ["classic"]), ("Honda Activa 6G", ["activa"])],
)


def test_words_to_digits():
    assert words_to_digits("labour five hundred rupees") == "labour 500 rupees"
    assert words_to_digits("two thousand five hundred km") == "2500 km"


def test_rules_extractor_example_from_prd():
    t = "Customer brought a Royal Enfield Classic 350, AP 39 AB 1234. Engine oil changed, brake pads replaced, chain adjusted. Labour charge 500 rupees."
    raw, _ = RulesExtractor().extract(t, CTX)
    ex, dropped = validate(raw, t)
    assert ex.reg_no.value == "AP39AB1234"
    assert ex.make_model.value == "Royal Enfield Classic 350"
    kinds = [(w.kind, w.description.value) for w in ex.work_items]
    assert ("part", "Engine oil") in kinds and ("part", "Brake shoe") in kinds
    labour = [w for w in ex.work_items if w.description.value == "Labour"]
    assert labour and labour[0].price_rupees.value == "500"
    # No price was spoken for parts: must stay empty
    assert all(w.price_rupees is None for w in ex.work_items if w.kind == "part")
    assert ex.customer_phone is None and ex.customer_name is None


def test_validator_drops_invented_values():
    t = "Activa, brake shoe replaced"
    fake = Extraction(
        reg_no=Grounded(value="AP39AB1234", evidence="AP 39 AB 1234"),
        customer_name=Grounded(value="Ravi", evidence="Ravi"),
        customer_phone=Grounded(value="9876543210", evidence="9876543210"),
        work_items=[
            WorkItem(kind="part", description=Grounded(value="Brake shoe", evidence="brake shoe"),
                     price_rupees=Grounded(value="350", evidence="350")),
            WorkItem(kind="labour", description=Grounded(value="Oil change", evidence="oil change")),
        ],
    )
    ex, dropped = validate(fake, t)
    assert ex.reg_no is None and ex.customer_name is None and ex.customer_phone is None
    assert len(ex.work_items) == 1 and ex.work_items[0].price_rupees is None
    assert {"reg_no", "customer_name", "customer_phone", "price", "work_item"} <= set(dropped)


def test_validator_keeps_spoken_price_in_words():
    t = "labour five hundred rupees"
    raw = Extraction(work_items=[WorkItem(kind="labour", description=Grounded(value="Labour", evidence="labour"),
                                          price_rupees=Grounded(value="500", evidence="five hundred rupees"))])
    ex, _ = validate(raw, t)
    assert ex.work_items[0].price_rupees.value == "500"


def test_validator_rejects_price_digits_not_spoken():
    t = "labour 50 rupees"
    raw = Extraction(work_items=[WorkItem(kind="labour", description=Grounded(value="Labour", evidence="labour"),
                                          price_rupees=Grounded(value="500", evidence="50 rupees"))])
    ex, _ = validate(raw, t)
    assert ex.work_items[0].price_rupees is None
