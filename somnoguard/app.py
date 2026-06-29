from flask import Flask, render_template

app = Flask(__name__)


@app.route('/')
def dashboard():
    return render_template('home.html')

@app.route('/detection')
def deteksi():
    return render_template('detection.html')

@app.route('/about')
def tentang():
    return render_template('about.html')


if __name__ == "__main__":
    # debug=True supaya server auto-reload saat file diubah
    app.run(debug=True, host="0.0.0.0", port=5000)
