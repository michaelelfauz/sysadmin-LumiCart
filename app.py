from __future__ import annotations

import io
import json
import os
from datetime import datetime
from typing import Any, Dict, List

from flask import Flask, jsonify, render_template, request, send_file
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
PRODUCTS_FILE = os.path.join(DATA_DIR, "products.json")
CART_FILE = os.path.join(DATA_DIR, "cart.json")
ORDERS_FILE = os.path.join(DATA_DIR, "orders.json")

app = Flask(__name__)


def read_json(path: str, default: Any) -> Any:
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as file:
            return json.load(file)
    except json.JSONDecodeError:
        return default


def write_json(path: str, data: Any) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as file:
        json.dump(data, file, ensure_ascii=False, indent=2)


def next_id(items: List[Dict[str, Any]]) -> int:
    if not items:
        return 1
    return max(item.get("id", 0) for item in items) + 1


def load_products() -> List[Dict[str, Any]]:
    return read_json(PRODUCTS_FILE, [])


def save_products(products: List[Dict[str, Any]]) -> None:
    write_json(PRODUCTS_FILE, products)


def load_cart() -> List[Dict[str, Any]]:
    return read_json(CART_FILE, [])


def save_cart(items: List[Dict[str, Any]]) -> None:
    write_json(CART_FILE, items)


def load_orders() -> List[Dict[str, Any]]:
    return read_json(ORDERS_FILE, [])


def save_orders(orders: List[Dict[str, Any]]) -> None:
    write_json(ORDERS_FILE, orders)


def format_invoice_number() -> str:
    now = datetime.now()
    return f"LC-{now.strftime('%Y%m%d-%H%M%S')}"


@app.route("/")
def index() -> str:
    return render_template("index.html")


@app.get("/api/products")
def get_products():
    return jsonify(load_products())


@app.post("/api/products")
def create_product():
    payload = request.get_json(force=True)
    products = load_products()
    product = {
        "id": next_id(products),
        "name": payload.get("name", "Produk baru").strip(),
        "price": float(payload.get("price", 0)),
        "image": payload.get("image", ""),
        "description": payload.get("description", ""),
    }
    products.append(product)
    save_products(products)
    return jsonify(product), 201


@app.put("/api/products/<int:product_id>")
def update_product(product_id: int):
    payload = request.get_json(force=True)
    products = load_products()
    updated = None
    for product in products:
        if product.get("id") == product_id:
            product["name"] = payload.get("name", product["name"]).strip()
            product["price"] = float(payload.get("price", product["price"]))
            product["image"] = payload.get("image", product["image"])
            product["description"] = payload.get("description", product["description"])
            updated = product
            break
    if updated is None:
        return jsonify({"error": "Produk tidak ditemukan"}), 404
    save_products(products)
    return jsonify(updated)


@app.delete("/api/products/<int:product_id>")
def delete_product(product_id: int):
    products = load_products()
    filtered = [product for product in products if product.get("id") != product_id]
    if len(filtered) == len(products):
        return jsonify({"error": "Produk tidak ditemukan"}), 404
    save_products(filtered)

    cart = load_cart()
    cart = [item for item in cart if item.get("product_id") != product_id]
    save_cart(cart)

    return jsonify({"status": "deleted"})


@app.get("/api/cart")
def get_cart():
    products = load_products()
    cart = load_cart()
    product_map = {product["id"]: product for product in products}
    merged = []
    for item in cart:
        product = product_map.get(item["product_id"])
        if not product:
            continue
        merged.append(
            {
                "product_id": product["id"],
                "name": product["name"],
                "price": product["price"],
                "image": product["image"],
                "qty": item.get("qty", 1),
            }
        )
    return jsonify(merged)


@app.post("/api/cart")
def add_to_cart():
    payload = request.get_json(force=True)
    product_id = int(payload.get("product_id"))
    qty = int(payload.get("qty", 1))
    cart = load_cart()
    for item in cart:
        if item.get("product_id") == product_id:
            item["qty"] = max(1, item.get("qty", 1) + qty)
            save_cart(cart)
            return jsonify(item)
    cart.append({"product_id": product_id, "qty": max(1, qty)})
    save_cart(cart)
    return jsonify({"product_id": product_id, "qty": max(1, qty)}), 201


@app.put("/api/cart/<int:product_id>")
def update_cart_item(product_id: int):
    payload = request.get_json(force=True)
    qty = int(payload.get("qty", 1))
    cart = load_cart()
    updated = None
    for item in cart:
        if item.get("product_id") == product_id:
            item["qty"] = max(1, qty)
            updated = item
            break
    if updated is None:
        return jsonify({"error": "Item tidak ditemukan"}), 404
    save_cart(cart)
    return jsonify(updated)


@app.delete("/api/cart/<int:product_id>")
def delete_cart_item(product_id: int):
    cart = load_cart()
    filtered = [item for item in cart if item.get("product_id") != product_id]
    if len(filtered) == len(cart):
        return jsonify({"error": "Item tidak ditemukan"}), 404
    save_cart(filtered)
    return jsonify({"status": "deleted"})


@app.post("/api/cart/clear")
def clear_cart():
    save_cart([])
    return jsonify({"status": "cleared"})


@app.post("/api/checkout")
def checkout():
    products = load_products()
    cart = load_cart()
    if not cart:
        return jsonify({"error": "Keranjang kosong"}), 400

    product_map = {product["id"]: product for product in products}
    line_items = []
    total = 0.0
    for item in cart:
        product = product_map.get(item["product_id"])
        if not product:
            continue
        qty = int(item.get("qty", 1))
        line_total = qty * float(product["price"])
        total += line_total
        line_items.append(
            {
                "name": product["name"],
                "price": product["price"],
                "qty": qty,
                "total": line_total,
            }
        )

    invoice_number = format_invoice_number()
    order = {
        "invoice": invoice_number,
        "date": datetime.now().isoformat(),
        "items": line_items,
        "total": total,
    }
    orders = load_orders()
    orders.append(order)
    save_orders(orders)
    save_cart([])

    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    pdf.setTitle(f"Invoice {invoice_number}")
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawString(40, height - 50, "INVOICE LUMICART")

    pdf.setFont("Helvetica", 11)
    pdf.drawString(40, height - 75, f"Nomor: {invoice_number}")
    pdf.drawString(40, height - 92, f"Tanggal: {datetime.now().strftime('%d/%m/%Y %H:%M')}")

    y = height - 130
    pdf.setFont("Helvetica-Bold", 11)
    pdf.drawString(40, y, "Produk")
    pdf.drawString(300, y, "Qty")
    pdf.drawString(360, y, "Harga")
    pdf.drawString(460, y, "Subtotal")

    pdf.setFont("Helvetica", 11)
    y -= 18
    for item in line_items:
        pdf.drawString(40, y, item["name"])
        pdf.drawString(300, y, str(item["qty"]))
        pdf.drawString(360, y, f"Rp {int(item['price']):,}".replace(",", "."))
        pdf.drawString(460, y, f"Rp {int(item['total']):,}".replace(",", "."))
        y -= 18
        if y < 80:
            pdf.showPage()
            y = height - 60

    pdf.setFont("Helvetica-Bold", 12)
    pdf.drawString(360, y - 10, "Total:")
    pdf.drawString(460, y - 10, f"Rp {int(total):,}".replace(",", "."))

    pdf.showPage()
    pdf.save()
    buffer.seek(0)

    return send_file(
        buffer,
        as_attachment=True,
        download_name=f"invoice-{invoice_number}.pdf",
        mimetype="application/pdf",
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8080, debug=True)
